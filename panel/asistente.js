// Crear una landing conversando. La IA pregunta una cosa a la vez; la dueña responde, pide sugerencias
// o dice "decídelo tú". Al final se arma la ficha, la IA escribe los textos y se construye la landing.
// Las preguntas fijas son instantáneas; la IA solo se llama cuando hace falta (nombres, leer un texto largo,
// decidir lo delegado y escribir la landing).
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plata = (n) => '$' + Math.round(n).toLocaleString('es-CL');
const numero = (t) => Number(String(t).replace(/[^\d]/g, '')) || 0;
const redondo = (n) => Math.max(990, Math.round(n / 1000) * 1000 - 10); // termina en 990
const slugify = (v) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const DECIDE = 'Decídelo tú';

export function crearAsistente({ root, request, subirMedio, paletas, clavesColor, alTerminar, modoAvanzado, volver }) {
  const f = { tipo: '', nombre: '', queEs: '', paraQuien: '', problema: '', comoFunciona: '', autor: '', tono: '', precio: 0, anterior: 0, costo: 0, proveedor: '', envio: null, garantia: null, paleta: '', fotos: [], generarFotos: false };
  const delegados = new Set();
  const mensajes = [];
  let ocupado = false, paso = null, slug = '', dictando = null;
  const fisico = () => f.tipo === 'physical';

  // ---------------------------------------------------------------- preguntas, en orden
  const PASOS = [
    { id: 'tipo', falta: () => !f.tipo, pregunta: () => '¡Hola! Vamos a crear tu landing conversando. Primero: ¿qué quieres vender?',
      chips: () => ['Producto digital', 'Producto físico (dropshipping)'], soloChips: true,
      guardar: (v) => { f.tipo = /f[ií]sico/i.test(v) ? 'physical' : 'digital'; } },
    { id: 'queEs', falta: () => !f.queEs, pregunta: () => fisico()
        ? 'Perfecto, un producto físico. Cuéntame cuál es y para qué sirve. Puedes decirme todo lo que sepas de una vez (precio, a quién le sirve, qué trae) y yo ordeno.'
        : 'Perfecto, un producto digital. ¿De qué se trata? Puedes contarme todo de una vez (qué es, para quién, qué incluye, precio) y yo ordeno.',
      guardar: async (v) => {
        f.queEs = v;
        if (v.length < 220) return;
        // Texto largo: la IA separa lo que ya dijo, para no volver a preguntarlo.
        decir('Déjame leer bien lo que me contaste…', 'espera');
        try {
          const { campos } = await request('/asistente', 'POST', { accion: 'interpretar', tipo: f.tipo, texto: v });
          for (const k of ['nombre', 'paraQuien', 'problema', 'comoFunciona', 'autor', 'queEs']) if (campos[k]) f[k] = campos[k];
          if (campos.precioCLP) f.precio = campos.precioCLP;
          if (campos.costoCLP && fisico()) f.costo = campos.costoCLP;
          const entendi = [f.nombre && `se llama "${f.nombre}"`, f.paraQuien && 'para quién es', f.problema && 'qué problema resuelve', f.comoFunciona && 'qué incluye', f.precio && `precio ${plata(f.precio)}`, f.costo && `costo ${plata(f.costo)}`].filter(Boolean);
          quitarEspera(); if (entendi.length) decir('Entendido. De lo que me contaste ya tengo: ' + entendi.join(', ') + '. Te pregunto solo lo que falta.');
        } catch { quitarEspera(); }
      } },
    { id: 'nombre', falta: () => !f.nombre, pregunta: () => '¿Cómo se llama el producto?', chips: () => ['Sugiéreme nombres'],
      guardar: async (v) => {
        if (v !== 'Sugiéreme nombres') { f.nombre = v.slice(0, 120); return; }
        decir('Pensando nombres…', 'espera');
        try { const { opciones } = await request('/asistente', 'POST', { accion: 'nombres', tipo: f.tipo, descripcion: f.queEs }); quitarEspera(); return { repreguntar: 'Aquí van algunas ideas. Elige una o escribe la tuya:', chips: [...opciones, 'Sugiéreme otros'] }; }
        catch (e) { quitarEspera(); return { repreguntar: 'No pude pedir sugerencias ahora (' + e.message + '). Escríbeme tú el nombre:' }; }
      }, alias: { 'Sugiéreme otros': 'Sugiéreme nombres' } },
    { id: 'paraQuien', falta: () => !f.paraQuien && !delegados.has('paraQuien'), pregunta: () => `¿Para quién es "${f.nombre}"? Piensa en la persona que lo compraría.`, chips: () => [DECIDE], delegable: true,
      guardar: (v) => { f.paraQuien = v; } },
    { id: 'problema', falta: () => !f.problema && !delegados.has('problema'), pregunta: () => '¿Qué problema le resuelve o qué gana esa persona?', chips: () => [DECIDE], delegable: true,
      guardar: (v) => { f.problema = v; } },
    { id: 'comoFunciona', falta: () => !f.comoFunciona && !delegados.has('comoFunciona'), pregunta: () => fisico() ? '¿Qué trae el paquete y cuáles son sus características principales? (medidas, materiales, colores…)' : '¿Qué recibe la persona al comprar? Por ejemplo: una guía en PDF, una plantilla HTML, un curso en video, una app que se abre en el navegador.', chips: () => [DECIDE], delegable: true,
      guardar: (v) => { f.comoFunciona = v; } },
    { id: 'fotos', falta: () => !f.fotos.length && !f.generarFotos && !f.sinFotos, pregunta: () => fisico() ? '¿Tienes fotos del producto? Súbelas aquí (puedes arrastrarlas). Si no tienes, las creo yo.' : '¿Tienes imágenes para la landing (portada, capturas del producto)? Súbelas aquí. Si no tienes, las creo yo.',
      chips: () => ['Créalas tú', 'Después las veo'], fotos: true,
      guardar: (v) => { if (v === 'Créalas tú') f.generarFotos = true; else if (v !== '__fotos__') f.sinFotos = true; } },
    { id: 'costo', falta: () => fisico() && !f.costo && !f.sinCosto, pregunta: () => '¿Cuánto te cuesta a ti cada unidad, puesta en Chile? (precio del proveedor más su envío). Es solo para calcular tu ganancia: no aparece en la landing.', chips: () => ['No lo sé todavía'], numero: true,
      guardar: (v) => { if (numero(v)) f.costo = numero(v); else f.sinCosto = true; } },
    { id: 'proveedor', falta: () => fisico() && !f.proveedor && !f.sinProveedor, pregunta: () => '¿Tienes el enlace del proveedor (AliExpress u otro)? Pégalo y lo guardo en privado para cuando haya que pedir.', chips: () => ['Después'],
      guardar: (v) => { if (/^https?:\/\//i.test(v)) f.proveedor = v.slice(0, 500); else f.sinProveedor = true; } },
    { id: 'envio', falta: () => fisico() && f.envio === null, pregunta: () => '¿Cuánto le cobras al cliente por el envío?', chips: () => ['Envío gratis', '$2.990', '$3.990', '$4.990'], numero: true,
      guardar: (v) => { f.envio = /gratis/i.test(v) ? 0 : numero(v); } },
    { id: 'precio', falta: () => !f.precio, pregunta: () => '¿A cuánto lo quieres vender? (en pesos chilenos)', numero: true,
      chips: () => (fisico() && f.costo ? ['Sugiéreme precios'] : fisico() ? [] : ['$9.990', '$14.990', '$24.990', 'Sugiéreme precios']),
      guardar: (v) => {
        if (v === 'Sugiéreme precios') {
          if (fisico() && f.costo) {
            const ops = [2.2, 2.8, 3.5].map((x) => redondo(f.costo * x));
            const linea = (p, t) => `${plata(p)} (${t}: te quedan ${plata(p - f.costo)} por venta, antes de publicidad y comisión de pago)`;
            return { repreguntar: `Con un costo de ${plata(f.costo)}, estas son tres opciones:\n• ${linea(ops[0], 'precio de entrada')}\n• ${linea(ops[1], 'equilibrado')}\n• ${linea(ops[2], 'más margen para anuncios')}\nEn dropshipping conviene que el precio sea al menos 2,5 veces el costo, para pagar la publicidad. Elige uno o escribe otro:`, chips: ops.map(plata) };
          }
          return { repreguntar: 'Para un producto digital sin costo por unidad, lo habitual es partir entre $9.990 y $24.990 y subir cuando ya hay ventas. Una guía corta suele ir en $9.990; un método completo con bonos, en $19.990 a $24.990. Elige uno o escribe otro:', chips: ['$9.990', '$14.990', '$19.990', '$24.990'] };
        }
        if (!numero(v)) return { repreguntar: 'Escríbeme el precio en números, por ejemplo 19990:' };
        f.precio = numero(v);
      } },
    { id: 'anterior', falta: () => f.anterior === 0 && !f.sinAnterior, pregunta: () => `¿Mostramos un precio anterior tachado al lado de ${plata(f.precio)}? Ayuda a que se vea la oferta, pero debe ser un precio real.`, numero: true,
      chips: () => [plata(redondo(f.precio * 1.4)), 'Sin precio tachado'],
      guardar: (v) => { const n = numero(v); if (n > f.precio) f.anterior = n; else f.sinAnterior = true; } },
    { id: 'garantia', falta: () => f.garantia === null, pregunta: () => fisico() ? '¿Cuántos días de garantía de satisfacción ofreces? (por ley el cliente ya tiene 10 días para retractarse de una compra a distancia)' : '¿Ofreces garantía de devolución? ¿Cuántos días?', numero: true,
      chips: () => (fisico() ? ['10 días', '30 días'] : ['7 días', '15 días', '30 días', 'Sin garantía']),
      guardar: (v) => { f.garantia = /sin/i.test(v) ? 0 : (numero(v) || 0); } },
    { id: 'autor', falta: () => !f.autor && !delegados.has('autor'), pregunta: () => '¿Con qué nombre o marca firmas la landing?', chips: () => ['Usa el nombre del producto', DECIDE], delegable: true,
      guardar: (v) => { f.autor = v === 'Usa el nombre del producto' ? f.nombre : v.slice(0, 120); } },
    { id: 'tono', falta: () => !f.tono && !delegados.has('tono'), pregunta: () => '¿Con qué tono le hablamos al cliente?', chips: () => ['Cercano', 'Directo', 'Sobrio', 'Cálido', DECIDE], delegable: true, soloChips: true,
      guardar: (v) => { f.tono = v.toLowerCase(); } },
    { id: 'paleta', falta: () => !f.paleta, pregunta: () => 'Último detalle: ¿qué colores te gustan para la landing? Después se pueden cambiar.', paletas: true, chips: () => [DECIDE], soloChips: true,
      guardar: (v) => { f.paleta = paletas[v] ? v : Object.keys(paletas)[fisico() ? 1 : 0]; } },
  ];

  // ---------------------------------------------------------------- conversación
  function decir(texto, clase = '') { mensajes.push({ rol: 'ia', texto, clase }); pintar(); }
  function quitarEspera() { for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i].clase === 'espera') mensajes.splice(i, 1); pintar(); }
  function siguiente() {
    paso = PASOS.find((p) => p.falta());
    if (!paso) return resumen();
    paso.chipsAhora = paso.chips?.() || [];
    decir(paso.pregunta());
  }
  async function responder(valor, visible = valor) {
    if (ocupado || !paso) return;
    valor = String(valor).trim(); if (!valor) return;
    mensajes.push({ rol: 'yo', texto: visible }); ocupado = true; pintar();
    try {
      const p = paso;
      if (p.delegable && valor === DECIDE) { delegados.add(p.id); decir('Listo, eso lo decido yo y te lo muestro al final.'); }
      else {
        const r = await p.guardar(p.alias?.[valor] || valor);
        if (r?.repreguntar) { p.chipsAhora = r.chips || []; ocupado = false; return decir(r.repreguntar); }
      }
      ocupado = false; siguiente();
    } catch (e) { ocupado = false; decir('Algo falló: ' + e.message + '. Probemos de nuevo.'); }
  }

  function resumen() {
    paso = { id: 'resumen', chipsAhora: [], final: true };
    const filas = [
      ['Tipo', fisico() ? 'Producto físico (dropshipping)' : 'Producto digital'], ['Nombre', f.nombre], ['Qué es', f.queEs],
      ['Para quién', f.paraQuien || 'Lo decido yo'], ['Qué resuelve', f.problema || 'Lo decido yo'], [fisico() ? 'Qué trae' : 'Qué recibe', f.comoFunciona || 'Lo decido yo'],
      ['Precio', plata(f.precio) + (f.anterior ? ` (antes ${plata(f.anterior)})` : '')],
      ...(fisico() ? [['Envío', f.envio ? plata(f.envio) : 'Gratis'], ...(f.costo ? [['Tu costo (privado)', plata(f.costo)], ['Te queda por venta', plata(f.precio - f.costo) + ' antes de publicidad y comisión']] : [])] : []),
      ['Garantía', f.garantia ? f.garantia + ' días' : 'Sin garantía'], ['Firma', f.autor || 'Lo decido yo'], ['Tono', f.tono || 'Lo decido yo'], ['Colores', f.paleta],
      ['Imágenes', f.fotos.length ? `${f.fotos.length} subida(s)` : f.generarFotos ? 'Las creo yo' : 'Después'],
    ];
    mensajes.push({ rol: 'ia', html: `<p>Esto es lo que tengo. Si está bien, creo la landing: escribo los textos y la armo. Tarda unos 3 minutos.</p><dl class="as-resumen">${filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` });
    pintar();
  }

  // ---------------------------------------------------------------- crear la landing
  async function esperarTrabajo(id, etiqueta) {
    let r;
    do { await new Promise((ok) => setTimeout(ok, 2000)); r = await request('/job/' + id); avance(`${etiqueta}: ${r.progreso || 'trabajando'}…`); } while (r.estado === 'ejecutando');
    if (r.estado !== 'completado') throw new Error(r.progreso || 'No se pudo completar');
  }
  function avance(t) { const el = root.querySelector('[data-as-avance]'); if (el) el.textContent = t; }
  async function crear() {
    if (ocupado) return;
    ocupado = true; paso = { id: 'creando', chipsAhora: [] };
    mensajes.push({ rol: 'yo', texto: 'Crear mi landing' });
    mensajes.push({ rol: 'ia', html: '<p><strong>Manos a la obra.</strong></p><p data-as-avance>Preparando…</p>', clase: 'espera' }); pintar();
    try {
      if (delegados.size) {
        avance('Decidiendo lo que me dejaste a mí…');
        const { campos } = await request('/asistente', 'POST', { accion: 'completar', tipo: f.tipo, campos: [...delegados], ficha: f });
        Object.assign(f, campos); delegados.clear();
      }
      f.autor ||= f.nombre; f.tono ||= 'cercano';
      const existentes = (await request('/landings')).landings;
      slug ||= slugify(f.nombre) || 'landing';
      if (!f.fotos.length) { const base = slug; for (let n = 2; existentes.includes(slug); n++) slug = `${base}-${n}`; }
      const tonos = paletas[f.paleta] || Object.values(paletas)[0];
      const ficha = {
        slug, nombre: f.nombre, url: '', plantilla: 'p4-infoproducto', tipo: f.tipo, queEs: f.queEs, paraQuien: f.paraQuien, problema: f.problema, comoFunciona: f.comoFunciona,
        autor: f.autor, tono: f.tono, pais: 'Chile',
        // Solo Chile por ahora: el precio en dólares se calcula solo, como referencia.
        precios: { CLP: { price: f.precio, compare_at: f.anterior || 0 }, USD: { price: Math.max(100, Math.round(f.precio / 950) * 100), compare_at: f.anterior ? Math.round(f.anterior / 950) * 100 : 0 } },
        garantia: { dias: f.garantia || 0 }, bonos: [], imagenes: f.fotos, entrega: { principal: [] },
        colores: Object.fromEntries(clavesColor.map((k, i) => [k, tonos[i]])),
        ...(fisico() ? { envio: { CLP: f.envio || 0 }, privado: { costoCLP: f.costo || 0, proveedorUrl: f.proveedor || '' } } : {}),
      };
      avance('Guardando los datos…');
      await request('/ficha', 'PUT', { slug, ficha, existingLanding: false });
      avance('Escribiendo los textos de la landing (unos 2 a 3 minutos)…');
      const j = await request('/write', 'POST', { slug });
      await esperarTrabajo(j.id, 'Escribiendo');
      avance('Armando la página…');
      await request('/build', 'POST', { slug });
      if (f.generarFotos) {
        avance('Creando la imagen de portada (1 a 2 minutos)…');
        try { const c = await request('/cambios', 'POST', { slug, instruccion: 'Crea la imagen de portada' }); await esperarTrabajo(c.id, 'Creando imagen'); } catch (e) { f.avisoImagen = e.message; }
      }
      quitarEspera(); ocupado = false; paso = { id: 'listo', chipsAhora: [], listo: true };
      mensajes.push({ rol: 'ia', html: `<p><strong>¡Tu landing está lista!</strong> Así quedó. ${f.avisoImagen ? 'No pude crear la imagen de portada (' + esc(f.avisoImagen) + '); puedes pedírmela de nuevo en "Pedir cambios".' : ''}</p><iframe class="as-vista" title="Vista previa de la landing" src="/l/${esc(slug)}/?t=${Date.now()}"></iframe><p>${fisico() ? '' : 'En el paso siguiente te pido el producto final (el archivo que recibe quien compra). '}Después puedes pedirme cambios conversando.</p>` });
      pintar();
    } catch (e) {
      quitarEspera(); ocupado = false; paso = { id: 'resumen', chipsAhora: [], final: true };
      decir('No pude terminar: ' + String(e.message).replace(/Codex/gi, 'la IA') + '. Tus respuestas siguen aquí: puedes intentar de nuevo.');
    }
  }

  // ---------------------------------------------------------------- fotos y dictado
  async function subirFotos(archivos) {
    const lista = [...archivos].filter((a) => /^image\//.test(a.type)).slice(0, 8);
    if (!lista.length || ocupado) return;
    if (!f.nombre) return decir('Primero dime el nombre del producto, y después subimos las fotos.');
    ocupado = true; decir(`Subiendo ${lista.length} imagen(es)…`, 'espera');
    try {
      if (!slug) { const existentes = (await request('/landings')).landings; slug = slugify(f.nombre) || 'landing'; const base = slug; for (let n = 2; existentes.includes(slug); n++) slug = `${base}-${n}`; }
      for (const a of lista) { const m = await subirMedio(a, slug); f.fotos.push(m.ruta); }
      quitarEspera(); ocupado = false;
      mensajes.push({ rol: 'yo', html: `<div class="as-fotos">${f.fotos.map((r) => `<img src="/l/${esc(slug)}/${esc(r)}" alt="Imagen subida">`).join('')}</div>` });
      decir(`Recibí ${f.fotos.length} imagen(es). Las uso en la landing.`);
      if (paso?.id === 'fotos') { paso.guardar('__fotos__'); siguiente(); } else pintar();
    } catch (e) { quitarEspera(); ocupado = false; decir('No pude subir las imágenes: ' + e.message); }
  }
  function dictar() {
    const Voz = window.SpeechRecognition || window.webkitSpeechRecognition;
    const caja = root.querySelector('[data-as-texto]');
    if (!Voz) return decir('Tu navegador no permite dictar. Funciona en Chrome o Edge.');
    if (dictando) { dictando.stop(); return; }
    const base = caja.value ? caja.value + ' ' : '';
    dictando = new Voz(); dictando.lang = 'es-CL'; dictando.interimResults = true; dictando.continuous = true;
    dictando.onresult = (e) => { caja.value = base + [...e.results].map((r) => r[0].transcript).join(' '); };
    dictando.onend = () => { dictando = null; root.querySelector('[data-as-mic]')?.setAttribute('aria-pressed', 'false'); caja.focus(); };
    dictando.onerror = () => { dictando?.stop(); };
    dictando.start(); root.querySelector('[data-as-mic]')?.setAttribute('aria-pressed', 'true');
  }

  // ---------------------------------------------------------------- pantalla
  function pintar() {
    const borrador = root.querySelector('[data-as-texto]')?.value || '';
    const chips = paso?.chipsAhora || [];
    const muestras = paso?.paletas ? `<div class="as-paletas">${Object.entries(paletas).map(([n, c]) => `<button type="button" data-as-chip="${esc(n)}" title="${esc(n)}"><span>${c.slice(0, 4).map((x) => `<i style="background:${esc(x)}"></i>`).join('')}</span>${esc(n)}</button>`).join('')}</div>` : '';
    const acciones = paso?.final ? '<div class="as-chips"><button type="button" class="b-primary" data-as-crear>Crear mi landing</button><button type="button" class="b-secondary" data-as-reiniciar>Empezar de nuevo</button></div>'
      : paso?.listo ? `<div class="as-chips"><button type="button" class="b-primary" data-as-abrir>${fisico() ? 'Seguir: ajustar la landing' : 'Seguir: subir el producto final'}</button><a class="b-secondary" href="/l/${esc(slug)}/" target="_blank" rel="noopener">Abrir en pestaña nueva</a></div>`
      : `${muestras}<div class="as-chips">${chips.map((c) => `<button type="button" class="b-secondary" data-as-chip="${esc(c)}">${esc(c)}</button>`).join('')}${paso?.fotos ? '<label class="b-secondary">Subir fotos<input type="file" accept="image/*" multiple hidden data-as-fotos></label>' : ''}</div>`;
    const escribir = paso && !paso.final && !paso.listo && paso.id !== 'creando' && !paso.soloChips;
    root.innerHTML = `<div class="asistente" data-as-zona>
      <div class="as-top"><button class="b-link" type="button" data-as-volver>← Mis landings</button><strong>Nueva landing</strong><button class="b-link" type="button" data-as-avanzado>Prefiero llenar el formulario</button></div>
      <div class="as-mensajes" aria-live="polite">${mensajes.map((m) => `<div class="as-m as-m--${m.rol} ${m.clase || ''}">${m.html || esc(m.texto).replace(/\n/g, '<br>')}</div>`).join('')}</div>
      ${ocupado && paso?.id !== 'creando' ? '' : acciones}
      ${escribir ? `<form class="as-entrada" data-as-form><textarea data-as-texto rows="2" placeholder="${paso.numero ? 'Escribe el monto…' : 'Escribe tu respuesta…'}" ${ocupado ? 'disabled' : ''}>${esc(borrador)}</textarea><button type="button" class="b-secondary" data-as-mic aria-pressed="false" title="Dictar con el micrófono">Dictar</button><button class="b-primary" type="submit" ${ocupado ? 'disabled' : ''}>Enviar</button></form>` : ''}
    </div>`;
    const caja = root.querySelector('.as-mensajes'); caja.scrollTop = caja.scrollHeight;
    if (escribir && !ocupado) root.querySelector('[data-as-texto]')?.focus();
  }

  const alClic = (e) => {
    const b = e.target.closest('button, a'); if (!b || !root.querySelector('[data-as-zona]')) return;
    if (b.dataset.asChip != null) return responder(b.dataset.asChip);
    if (b.hasAttribute('data-as-crear')) return crear();
    if (b.hasAttribute('data-as-mic')) return dictar();
    if (b.hasAttribute('data-as-reiniciar')) { cerrar(); return crearAsistente({ root, request, subirMedio, paletas, clavesColor, alTerminar, modoAvanzado, volver }); }
    if (b.hasAttribute('data-as-volver')) { cerrar(); return volver(); }
    if (b.hasAttribute('data-as-avanzado')) { cerrar(); return modoAvanzado(); }
    if (b.hasAttribute('data-as-abrir')) { cerrar(); return alTerminar(slug); }
  };
  const alEnviar = (e) => { if (!e.target.matches('[data-as-form]')) return; e.preventDefault(); const caja = root.querySelector('[data-as-texto]'); const v = caja.value; caja.value = ''; dictando?.stop(); responder(v); };
  const alTeclear = (e) => { if (e.target.matches('[data-as-texto]') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
  const alCambiar = (e) => { if (e.target.matches('[data-as-fotos]')) subirFotos(e.target.files); };
  const alSoltar = (e) => { if (!root.querySelector('[data-as-zona]') || !e.dataTransfer?.files?.length) return; e.preventDefault(); subirFotos(e.dataTransfer.files); };
  const alArrastrar = (e) => { if (root.querySelector('[data-as-zona]')) e.preventDefault(); };
  function cerrar() { dictando?.stop(); root.removeEventListener('click', alClic); root.removeEventListener('submit', alEnviar); root.removeEventListener('keydown', alTeclear); root.removeEventListener('change', alCambiar); root.removeEventListener('drop', alSoltar); root.removeEventListener('dragover', alArrastrar); }
  root.addEventListener('click', alClic); root.addEventListener('submit', alEnviar); root.addEventListener('keydown', alTeclear); root.addEventListener('change', alCambiar); root.addEventListener('drop', alSoltar); root.addEventListener('dragover', alArrastrar);

  siguiente();
  return { cerrar };
}
