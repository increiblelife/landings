// Editar una landing conversando. A la izquierda el chat con la IA; a la derecha la landing, que se actualiza sola.
// La IA actúa como agente: lo simple (precio, envío, garantía, subir el producto final, deshacer, exportar)
// lo hace al instante; lo demás (textos, secciones, colores, imágenes) lo trabaja con el modelo de IA.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plata = (n) => '$' + Math.round(n).toLocaleString('es-CL');
const numero = (t) => Number(String(t).replace(/[^\d]/g, '')) || 0;

export async function crearConversacion({ root, request, subirBinario, descargarZip, slug, volver, modoAvanzado, recienCreada = false }) {
  let ficha, producto, ocupado = false, pendiente = null, vista = 'escritorio', sello = Date.now();
  const mensajes = [];
  const fisico = () => (ficha.tipo || producto?.tipo) === 'physical';
  const entregas = () => (ficha.entrega.principal ||= []);

  async function cargar() {
    const d = await request('/landing?slug=' + encodeURIComponent(slug));
    producto = d.producto;
    ficha = d.ficha || { slug, nombre: producto?.nombre, precios: producto?.precios, bonos: producto?.bonos, imagenes: producto?.imagenes, garantia: producto?.garantia, colores: producto?.colores, fuentes: producto?.fuentes };
    ficha.entrega = producto?.entrega || ficha.entrega || { principal: [] };
    ficha.entrega.principal ||= [];
    if (producto?.bonos) ficha.bonos = structuredClone(producto.bonos);
    ficha.bonos ||= [];
    return d;
  }
  // Guardar reconstruye la landing (unos segundos). Mientras tanto no se aceptan otras acciones.
  const guardar = async () => {
    const yaOcupado = ocupado; ocupado = true; if (!yaOcupado) pintar();
    try { await request('/ficha', 'PUT', { slug, ficha, existingLanding: true }); sello = Date.now(); }
    finally { ocupado = yaOcupado; }
  };

  // ---------------------------------------------------------------- mensajes
  const decir = (texto, extra = {}) => { mensajes.push({ rol: 'ia', texto, ...extra }); pintar(); };
  const quitarEspera = () => { for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i].espera) mensajes.splice(i, 1); };
  function estado() {
    const p = ficha.precios?.CLP || {};
    const lista = entregas();
    const lineas = [`Precio: ${plata(p.price || 0)}${p.compare_at > p.price ? ` (antes ${plata(p.compare_at)})` : ''}`];
    if (fisico()) lineas.push(`Envío: ${ficha.envio?.CLP ? plata(ficha.envio.CLP) : 'gratis'}`);
    else lineas.push(lista.length ? `Producto final: ${lista.map((e) => e.nombre).join(', ')}` : 'Producto final: todavía no lo has subido');
    lineas.push(`Garantía: ${ficha.garantia?.dias ? ficha.garantia.dias + ' días' : 'sin garantía'}`);
    return lineas.join('\n');
  }
  function pedirProducto() {
    decir('Falta lo más importante: el producto final, es decir, el archivo que recibe la persona después de pagar (un ZIP, un PDF, un video). Súbelo aquí mismo y yo lo dejo guardado en privado. También puedes arrastrarlo a esta ventana.', { acciones: [['Subir el producto final', 'producto'], ['Es un enlace, no un archivo', 'enlace'], ['Lo subo después', 'despues']] });
  }

  // ---------------------------------------------------------------- acciones del agente
  async function conIA(instruccion, etiqueta = 'Trabajando en el cambio') {
    mensajes.push({ rol: 'ia', texto: etiqueta + '… (1 a 3 minutos)', espera: true }); ocupado = true; pintar();
    try {
      // Si la landing aún no tiene textos, lo primero es escribirla completa a partir de la ficha.
      const j = producto ? await request('/cambios', 'POST', { slug, instruccion }) : await request('/write', 'POST', { slug });
      let r;
      do { await new Promise((ok) => setTimeout(ok, 2000)); r = await request('/job/' + j.id); const el = root.querySelector('[data-cv-avance]'); if (el) el.textContent = `${etiqueta}: ${r.progreso || 'trabajando'}…`; } while (r.estado === 'ejecutando');
      if (r.estado !== 'completado') throw new Error(r.progreso || 'No se pudo completar');
      const d = await cargar(); sello = Date.now();
      const resumen = [...(d.chat || [])].reverse().find((m) => m.rol === 'ia')?.texto || r.progreso || 'Listo.';
      quitarEspera(); ocupado = false;
      decir(resumen + '\n\nMira cómo quedó a la derecha.', { acciones: [['Deshacer este cambio', 'deshacer']] });
    } catch (e) {
      quitarEspera(); ocupado = false; await cargar().catch(() => {});
      decir('No pude hacer el cambio: ' + String(e.message).replace(/Codex/gi, 'la IA') + '. Puedes pedírmelo de otra forma.');
    }
  }
  async function cambiarPrecio(n) {
    if (n < 500) return decir('Ese precio se ve muy bajo. Escríbemelo completo, por ejemplo 19990.');
    ficha.precios.CLP.price = n;
    if (!(ficha.precios.CLP.compare_at > n)) ficha.precios.CLP.compare_at = 0;
    ficha.precios.USD = { price: Math.max(100, Math.round(n / 950) * 100), compare_at: ficha.precios.CLP.compare_at ? Math.round(ficha.precios.CLP.compare_at / 950) * 100 : 0 };
    await guardar();
    decir(`Listo. El precio ahora es ${plata(n)}: ya se muestra en la landing y es lo que se cobra.`);
  }
  async function subirProducto(archivos, destino = 'principal') {
    const lista = [...archivos]; if (!lista.length || ocupado) return;
    const grande = lista.find((a) => a.size > 50 * 1024 * 1024);
    if (grande) return decir(`"${grande.name}" pesa más de 50 MB, que es el máximo. Comprímelo o divídelo en partes y vuelve a subirlo.`);
    mensajes.push({ rol: 'yo', texto: 'Archivo: ' + lista.map((a) => a.name).join(', ') });
    mensajes.push({ rol: 'ia', texto: 'Subiendo y guardando en privado…', espera: true }); ocupado = true; pintar();
    try {
      const donde = destino === 'principal' ? entregas() : (ficha.bonos[Number(destino)].entrega ||= []);
      for (const a of lista) donde.push(await subirBinario('/archivo?slug=' + encodeURIComponent(slug) + '&nombre=' + encodeURIComponent(a.name), a));
      await guardar();
      quitarEspera(); ocupado = false;
      decir(destino === 'principal'
        ? `Guardado. Quien compre "${ficha.nombre}" va a recibir: ${entregas().map((e) => e.nombre).join(', ')}. Solo lo puede descargar quien pagó.`
        : `Guardado. El bono "${ficha.bonos[Number(destino)].nombre}" ahora entrega: ${donde.map((e) => e.nombre).join(', ')}.`,
        { acciones: [['Subir otro archivo', 'producto'], ['Ver qué entrega la landing', 'entregas']] });
    } catch (e) { quitarEspera(); ocupado = false; await cargar().catch(() => {}); decir('No pude subir el archivo: ' + e.message); }
  }
  async function subirFotos(archivos) {
    const lista = [...archivos].slice(0, 6); if (!lista.length || ocupado) return;
    mensajes.push({ rol: 'ia', texto: 'Subiendo imágenes…', espera: true }); ocupado = true; pintar();
    try {
      const rutas = [];
      for (const a of lista) rutas.push((await subirBinario('/medio?slug=' + encodeURIComponent(slug) + '&nombre=' + encodeURIComponent(a.name), a)).ruta);
      quitarEspera(); ocupado = false;
      mensajes.push({ rol: 'yo', html: `<div class="as-fotos">${rutas.map((r) => `<img src="/l/${esc(slug)}/${esc(r)}" alt="Imagen subida">`).join('')}</div>` });
      pendiente = { tipo: 'fotos', rutas };
      decir(`Recibí ${rutas.length} imagen(es). ¿Dónde las uso?`, { acciones: [['De portada', 'foto-portada'], ['Decide tú dónde quedan mejor', 'foto-decide'], ['Solo guárdalas', 'foto-guardar']] });
    } catch (e) { quitarEspera(); ocupado = false; decir('No pude subir las imágenes: ' + e.message); }
  }
  async function deshacer() {
    ocupado = true; pintar();
    try {
      const r = await request('/deshacer', 'POST', { slug });
      if (r.confirmar) { ocupado = false; pendiente = { tipo: 'deshacer' }; return decir('Hay cambios hechos a mano después de ese. ¿Vuelvo atrás igual?', { acciones: [['Sí, vuelve atrás', 'deshacer-si'], ['No, déjalo', 'nada']] }); }
      await cargar(); sello = Date.now(); ocupado = false; decir('Listo, volví a la versión anterior.');
    } catch (e) { ocupado = false; decir('No pude deshacer: ' + e.message); }
  }
  function verEntregas() {
    const filas = entregas().map((e, i) => [e.nombre + (e.tipo === 'enlace' ? ' (enlace)' : ''), 'quitar:principal:' + i]);
    ficha.bonos.forEach((b, bi) => (b.entrega || []).forEach((e, i) => filas.push([`${e.nombre} · bono "${b.nombre}"`, `quitar:${bi}:${i}`])));
    if (!filas.length) return pedirProducto();
    decir('Esto es lo que entrega la landing a quien compra. Toca uno para quitarlo:', { acciones: [...filas.map(([t, a]) => ['Quitar: ' + t, a]), ['Subir otro archivo', 'producto']] });
  }

  // Entiende lo que se puede hacer al instante. Devuelve true si se hizo cargo.
  async function alInstante(texto) {
    const t = texto.toLowerCase(), n = numero(texto);
    if (pendiente?.tipo === 'precio') { pendiente = null; if (n) { await cambiarPrecio(n); return true; } }
    if (pendiente?.tipo === 'enlace') {
      const url = texto.match(/https?:\/\/\S+/i)?.[0]; pendiente = null;
      if (!url) { decir('No vi un enlace que empiece con https://. Si quieres, inténtalo de nuevo con "Subir el producto final".'); return true; }
      entregas().push({ id: crypto.randomUUID(), nombre: texto.replace(url, '').trim().slice(0, 80) || 'Acceso al producto', tipo: 'enlace', url });
      await guardar(); decir('Guardado. Quien compre recibirá ese enlace en su página de acceso.'); return true;
    }
    if (/^(deshacer|deshaz|vuelve atr[aá]s)/.test(t)) { await deshacer(); return true; }
    if (/(export|zip|descargar la landing|publicar)/.test(t)) { await accion('exportar'); return true; }
    if (/(subir|sube|cargar|adjuntar).*(producto|archivo|entregable|pdf|zip)/.test(t)) { pedirProducto(); return true; }
    if (/(qu[eé] (recibe|entrega)|entregables)/.test(t)) { verEntregas(); return true; }
    if (/\b(precio|vale|cuesta|c[oó]bra)/.test(t) && n >= 500 && !/(bono|adicional|env[ií]o|tachado|anterior|antes)/.test(t)) {
      pendiente = { tipo: 'confirmar-precio', n, texto };
      decir(`Entendí que quieres cambiar el precio de ${plata(ficha.precios.CLP.price)} a ${plata(n)}. ¿Es eso?`, { acciones: [['Sí, cámbialo', 'precio-si'], ['No, es otra cosa', 'precio-no']] });
      return true;
    }
    if (fisico() && /env[ií]o/.test(t) && (n || /gratis/.test(t)) && !/texto|frase|secci[oó]n/.test(t)) {
      ficha.envio = { CLP: /gratis/.test(t) ? 0 : n }; await guardar();
      decir(`Listo. El envío ahora es ${ficha.envio.CLP ? plata(ficha.envio.CLP) : 'gratis'} y así se cobra en el formulario de compra.`); return true;
    }
    return false;
  }

  async function accion(a) {
    if (ocupado) return;
    if (a === 'producto') return root.querySelector('[data-cv-producto]').click();
    if (a === 'fotos') return root.querySelector('[data-cv-fotos]').click();
    if (a === 'enlace') { pendiente = { tipo: 'enlace' }; return decir('Pega aquí el enlace (debe empezar con https://). Si quieres, escribe antes un nombre, por ejemplo: "Curso en video https://…"'); }
    if (a === 'despues') return decir('De acuerdo. Cuando lo tengas, toca "Subir producto final" aquí abajo. Mientras no esté, quien compre no recibirá ningún archivo.');
    if (a === 'precio') { pendiente = { tipo: 'precio' }; return decir(`Hoy está en ${plata(ficha.precios.CLP.price)}. ¿A cuánto lo dejamos?`); }
    if (a === 'precio-si') { const n = pendiente?.n; pendiente = null; return n ? cambiarPrecio(n) : null; }
    if (a === 'precio-no') { const t = pendiente?.texto; pendiente = null; return t ? conIA(t) : null; }
    if (a === 'deshacer') return deshacer();
    if (a === 'deshacer-si') { pendiente = null; await request('/deshacer', 'POST', { slug, confirmar: true }); await cargar(); sello = Date.now(); return decir('Listo, volví a la versión anterior.'); }
    if (a === 'nada') { pendiente = null; return decir('De acuerdo, no cambio nada.'); }
    if (a === 'entregas') return verEntregas();
    if (a === 'estado') return decir(estado());
    if (a === 'exportar') { try { await descargarZip(slug); decir('Descargué el ZIP de la landing a tu computador. Ese archivo es el que se sube a Hostinger.'); } catch (e) { decir('No pude exportar: ' + e.message); } return; }
    if (a === 'portada') return conIA('Crea la imagen de portada', 'Creando la imagen de portada');
    if (a.startsWith('foto-')) {
      const rutas = pendiente?.rutas || []; pendiente = null;
      if (a === 'foto-guardar' || !rutas.length) return decir('Quedaron guardadas en la biblioteca de la landing. Pídeme usarlas cuando quieras.');
      return conIA(a === 'foto-portada' ? `Usa la imagen "${rutas[0]}" como imagen de portada (sección hero).${rutas.length > 1 ? ` Las demás imágenes (${rutas.slice(1).join(', ')}) úsalas donde queden mejor.` : ''}` : `Usa estas imágenes en la landing donde queden mejor: ${rutas.join(', ')}.`, 'Poniendo las imágenes');
    }
    if (a.startsWith('quitar:')) {
      const [, donde, i] = a.split(':');
      const lista = donde === 'principal' ? entregas() : ficha.bonos[Number(donde)].entrega;
      const [fuera] = lista.splice(Number(i), 1); await guardar();
      return decir(`Quité "${fuera?.nombre}". Ya no se entrega a quien compre.`);
    }
    if (a.startsWith('texto:')) return enviar(a.slice(6));
  }
  async function enviar(texto) {
    texto = String(texto).trim(); if (!texto || ocupado) return;
    mensajes.push({ rol: 'yo', texto }); pintar();
    try { if (!(await alInstante(texto))) await conIA(texto); } catch (e) { ocupado = false; decir('Algo falló: ' + e.message); }
  }

  // ---------------------------------------------------------------- pantalla
  const RAPIDAS = () => [
    ...(fisico() ? [] : [['Subir producto final', 'producto']]), ['Subir fotos', 'fotos'], ['Cambiar el precio', 'precio'],
    ['Crear imagen de portada', 'portada'], ['Deshacer', 'deshacer'], ['Exportar ZIP', 'exportar'],
  ];
  const IDEAS = ['Haz el titular más directo', 'Agrega una pregunta frecuente', 'Cambia los colores a algo más cálido', 'Acorta los textos'];
  function pintar() {
    const borrador = root.querySelector('[data-cv-texto]')?.value || '';
    const previo = root.querySelector('.cv-mensajes');
    root.innerHTML = `<div class="conversacion" data-cv-zona>
      <div class="cv-top"><button class="b-link" type="button" data-cv-volver>← Mis landings</button><strong>${esc(ficha.nombre || slug)}</strong><button class="b-link" type="button" data-cv-avanzado>Modo avanzado (formularios)</button></div>
      <div class="cv-cuerpo">
        <section class="cv-chat" aria-label="Conversación con la IA">
          <div class="cv-mensajes" aria-live="polite">${mensajes.map((m, i) => `<div class="as-m as-m--${m.rol} ${m.espera ? 'espera' : ''}"${m.espera ? ' data-cv-avance' : ''}>${m.html || esc(m.texto).replace(/\n/g, '<br>')}${m.acciones && i === mensajes.length - 1 && !ocupado ? `<div class="as-chips cv-acciones">${m.acciones.map(([t, a]) => `<button type="button" class="b-secondary" data-cv-accion="${esc(a)}">${esc(t)}</button>`).join('')}</div>` : ''}</div>`).join('')}</div>
          <div class="as-chips cv-rapidas">${RAPIDAS().map(([t, a]) => `<button type="button" class="b-secondary" data-cv-accion="${esc(a)}" ${ocupado ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div>
          <form class="as-entrada" data-cv-form><textarea data-cv-texto rows="2" placeholder="Dime qué quieres cambiar…" ${ocupado ? 'disabled' : ''}>${esc(borrador)}</textarea><button type="button" class="b-secondary" data-cv-mic aria-pressed="false" title="Dictar con el micrófono">Dictar</button><button class="b-primary" type="submit" ${ocupado ? 'disabled' : ''}>Enviar</button></form>
          <input type="file" hidden data-cv-producto multiple><input type="file" hidden data-cv-fotos accept="image/*" multiple>
        </section>
        <section class="cv-vista" aria-label="Vista previa">
          <div class="cv-vista-top"><div class="seg"><button type="button" data-cv-vista="escritorio" aria-pressed="${vista === 'escritorio'}">Escritorio</button><button type="button" data-cv-vista="celular" aria-pressed="${vista === 'celular'}">Celular</button></div><a class="b-link" href="/l/${esc(slug)}/" target="_blank" rel="noopener">Abrir en pestaña nueva ↗</a></div>
          <div class="cv-marco cv-marco--${vista}">${producto ? `<iframe title="Vista previa de la landing" src="/l/${esc(slug)}/?t=${sello}"></iframe>` : '<p class="empty-state">Esta landing todavía no tiene textos. Pídeme que la escriba.</p>'}</div>
        </section>
      </div></div>`;
    const caja = root.querySelector('.cv-mensajes'); caja.scrollTop = previo && !mensajes.length ? 0 : caja.scrollHeight;
    if (!ocupado) root.querySelector('[data-cv-texto]')?.focus({ preventScroll: true });
  }

  let dictando = null;
  function dictar() {
    const Voz = window.SpeechRecognition || window.webkitSpeechRecognition, caja = root.querySelector('[data-cv-texto]');
    if (!Voz) return decir('Tu navegador no permite dictar. Funciona en Chrome o Edge.');
    if (dictando) return dictando.stop();
    const base = caja.value ? caja.value + ' ' : '';
    dictando = new Voz(); dictando.lang = 'es-CL'; dictando.interimResults = true; dictando.continuous = true;
    dictando.onresult = (e) => { const c = root.querySelector('[data-cv-texto]'); if (c) c.value = base + [...e.results].map((r) => r[0].transcript).join(' '); };
    dictando.onend = () => { dictando = null; root.querySelector('[data-cv-mic]')?.setAttribute('aria-pressed', 'false'); };
    dictando.onerror = () => dictando?.stop();
    dictando.start(); root.querySelector('[data-cv-mic]')?.setAttribute('aria-pressed', 'true');
  }

  const dentro = () => root.querySelector('[data-cv-zona]');
  const alClic = (e) => {
    const b = e.target.closest('button'); if (!b || !dentro()) return;
    if (b.dataset.cvAccion != null) return accion(b.dataset.cvAccion);
    if (b.dataset.cvVista) { vista = b.dataset.cvVista; return pintar(); }
    if (b.hasAttribute('data-cv-mic')) return dictar();
    if (b.hasAttribute('data-cv-volver')) { cerrar(); return volver(); }
    if (b.hasAttribute('data-cv-avanzado')) { cerrar(); return modoAvanzado(slug); }
  };
  const alEnviar = (e) => { if (!e.target.matches('[data-cv-form]')) return; e.preventDefault(); const c = root.querySelector('[data-cv-texto]'), v = c.value; c.value = ''; dictando?.stop(); enviar(v); };
  const alTeclear = (e) => { if (e.target.matches('[data-cv-texto]') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
  const alCambiar = (e) => { if (e.target.matches('[data-cv-producto]')) subirProducto(e.target.files); else if (e.target.matches('[data-cv-fotos]')) subirFotos(e.target.files); };
  // Arrastrar archivos a la ventana: las imágenes van a la landing; cualquier otro archivo es el producto final.
  const alSoltar = (e) => { if (!dentro() || !e.dataTransfer?.files?.length) return; e.preventDefault(); const fs = [...e.dataTransfer.files]; if (fs.every((a) => /^image\//.test(a.type))) subirFotos(fs); else subirProducto(fs); };
  const alArrastrar = (e) => { if (dentro()) e.preventDefault(); };
  const eventos = [['click', alClic], ['submit', alEnviar], ['keydown', alTeclear], ['change', alCambiar], ['drop', alSoltar], ['dragover', alArrastrar]];
  function cerrar() { dictando?.stop(); for (const [n, f] of eventos) root.removeEventListener(n, f); }
  for (const [n, f] of eventos) root.addEventListener(n, f);

  // ---------------------------------------------------------------- inicio
  root.innerHTML = '<p class="builder-message">Abriendo la landing…</p>';
  const d = await cargar();
  for (const m of (d.chat || []).slice(-8)) mensajes.push({ rol: m.rol === 'usuario' ? 'yo' : 'ia', texto: m.texto });
  mensajes.push({ rol: 'ia', texto: (recienCreada ? `Tu landing "${ficha.nombre}" ya está armada. ` : `Estás editando "${ficha.nombre || slug}". `) + 'Así está hoy:\n' + estado() + '\n\nDime qué quieres cambiar con tus palabras, o usa los botones de abajo.', acciones: IDEAS.map((t) => [t, 'texto:' + t]) });
  if (!fisico() && producto && !entregas().length) pedirProducto(); else pintar();
  return { cerrar };
}
