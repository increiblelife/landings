import { crearAsistente } from './asistente.js';
import { crearConversacion } from './conversacion.js';
const COLORS = {
  primary: '#0F2C32', accent: '#D4874A', bg2: '#9CC3A6',
  text: '#EDE7DC', muted: '#A3B6B8', secondary: '#14363D'
};
const PALETTES = {
  Temple: Object.values(COLORS),
  Océano: ['#153B50', '#E9A35B', '#B9D8D8', '#F7F5EF', '#77939B', '#22566A'],
  Bosque: ['#264638', '#B87846', '#C4D2B5', '#F7F3E7', '#93A68D', '#385947'],
  Ciruela: ['#49334C', '#C77F72', '#E1C8BF', '#FAF1E9', '#AB939C', '#60465F'],
  Arena: ['#4B4035', '#BE8053', '#D8C6A7', '#FAF5E9', '#A69B89', '#655747'],
  Grafito: ['#252D35', '#D09365', '#C9D3D7', '#F4F4F1', '#91A0A7', '#414E58']
};
const COLOR_LABELS = ['Principal', 'Acento', 'Fondo secundario', 'Texto', 'Texto secundario', 'Secundario'];
const STEPS = ['Producto', 'Precios y bonos', 'Estilo', 'Textos', 'Construir y ver'];
const LABELS = {
  titulo: 'Título', bajada: 'Bajada', texto: 'Texto', boton: 'Botón', items: 'Ítems',
  pregunta: 'Pregunta', respuesta: 'Respuesta', preguntas: 'Preguntas', beneficios: 'Beneficios',
  imagen: 'Imagen', alt: 'Descripción de la imagen', firma: 'Firma', dias: 'Días',
  fases: 'Etapas', rutas: 'Rutas', si: 'Para quién sí', no: 'Para quién no',
  etiqueta: 'Etiqueta', textoInicial: 'Texto inicial', valorInicial: 'Valor inicial',
  min: 'Mínimo', max: 'Máximo', tituloRutas: 'Título de las rutas', tituloNo: 'Título de exclusiones',
  textoTotal: 'Texto del total', notaPrecio: 'Nota del precio', columnas: 'Columnas',
  copyright: 'Derechos de autor', terminos: 'Términos', url: 'Enlace', marca: 'Marca',
  navPasos: 'Enlace a pasos', navContenido: 'Enlace a contenido', navFaq: 'Enlace a preguntas',
  nombre: 'Nombre', nombreLegal: 'Nombre legal', marcaLogo: 'Marca del logotipo', tipo: 'Tipo',
  meta: 'Información de la página', title: 'Título de la página', description: 'Descripción',
  themeColor: 'Color del navegador', og: 'Vista al compartir', colores: 'Colores', fuentes: 'Fuentes',
  precios: 'Precios', bonos: 'Bonos', pasarelas: 'Pasarelas de pago', vendedor: 'Datos del vendedor',
  imagenes: 'Imágenes', videos: 'Videos', CLP: 'Pesos chilenos', USD: 'Dólares',
  price: 'Precio', compare_at: 'Precio anterior', name: 'Nombre', value: 'Valor',
  correo: 'Correo', privacidad: 'Correo de privacidad', domicilio: 'Domicilio', rut: 'RUT',
  fecha: 'Fecha', anio: 'Año', internacional: 'Internacional', CL: 'Chile',
  hechos: 'Datos', negrita: 'Texto destacado', enlace: 'Enlace', urlEnlace: 'Dirección del enlace'
};
Object.assign(LABELS, {plantilla:'Plantilla',slug:'Dirección de la landing',secciones:'Secciones',activa:'Sección activa',delay:'Retraso de animación',pieDelay:'Retraso del pie',fasesDelay:'Retraso de etapas',valKey:'Clave del valor',valorCLP:'Valor en pesos',visual:'Recurso visual',legalGarantia:'Texto legal de garantía'});
Object.assign(LABELS, {"textos":"Textos generales","garantia":"Correo para garantía","ahorras":"Etiqueta de ahorro","bonoSingular":"Prefijo de un bono incluido","bonoPlural":"Prefijo de varios bonos incluidos","valor":"Etiqueta de valor","pagoCLP":"Pago seguro en pesos","pagoUSD":"Pago seguro en dólares","monedaCLP":"Cambiar a dólares","monedaUSD":"Cambiar a pesos","gratis":"Etiqueta gratis","agregalo":"Etiqueta de adicional","incluido":"Etiqueta incluido","total":"Etiqueta total","pais":"País","telefono":"Teléfono","opcional":"Indicador opcional","cerrar":"Cerrar formulario","conectorLegal":"Conector de enlaces legales","garantiaLegal":"Texto de garantía ({dias})","errorNombre":"Error de nombre","errorCorreo":"Error de correo","errorPago":"Error de medio de pago","cargando":"Mensaje de carga","errorCarga":"Error al cargar medios de pago","errorOrden":"Error al crear orden","agregar":"Agregar adicional","por":"Conector de precio","autor":"Autor","poster":"Portada del video","video":"Video","videoAlt":"Descripción del video","caption":"Pie de imagen o video","aria":"Descripción accesible","medio":"Punto medio","step":"Paso de la escala","mid":"Frase oculta en celular","final":"Última frase del anuncio","separador":"Separador del anuncio","ariaMarca":"Nombre accesible de marca","erroresTitulo":"Título de errores","errorItems":"Errores","totalLabel":"Etiqueta del valor total","hoyLabel":"Etiqueta del precio actual","productoResumen":"Nombre en el resumen","hint":"Ayuda del correo","etiquetaPago":"Etiqueta del pago","marketing":"Casilla de novedades","legalAntes":"Texto legal inicial","linkTerminos":"Enlace de términos","linkPrivacidad":"Enlace de privacidad","linkGarantia":"Enlace de garantía","monedaTexto":"Texto inicial para cambiar moneda","notaRutas":"Nota de rutas","bloquePropio":"Bloque interactivo","js":"Archivo JavaScript","legales":"Páginas legales","_ayuda":"Ayuda","activo":"Activo","descripcion":"Descripción","entrega":"Entrega","id":"Identificador","precio":"Precio","precioAnterior":"Precio anterior","primary":"Color principal","accent":"Color de acento"});
const SECTIONS = {
  masthead: 'Anuncio', announce: 'Anuncio', hero: 'Portada', pains: 'Problema', problema: 'Problema',
  pasos: 'Cómo funciona', 'como-funciona': 'Cómo funciona', 'bloque-propio': 'Bloque interactivo',
  'fases-rutas': 'Etapas y rutas', galeria: 'Galería', capitulos: 'Contenido', contenido: 'Contenido',
  'para-quien': 'Para quién', oferta: 'Oferta', bonos: 'Bonos', autor: 'Autor', garantia: 'Garantía',
  faq: 'Preguntas frecuentes', cierre: 'Cierre', footer: 'Pie de página', 'barra-fija': 'Barra fija', checkout: 'Pago'
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const money = value => value ? '$' + Number(value).toLocaleString('es-CL') : '';
const number = value => Number(String(value || '').replace(/[^\d]/g, '')) || 0;
const dollars = value => value ? String(Number(value) / 100) : '';
const cents = value => Math.round((Number(String(value).replace(',', '.')) || 0) * 100);
const safeColor = value => /^#[0-9a-f]{6}$/i.test(value || '');
const slugify = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function iniciarBuilder(opciones = {}) {
  const root = document.querySelector('[data-builder]');
  const sb = opciones.auth ? opciones : opciones.sb;
  const transport = opciones.api || fetch;
  let ficha = {}, producto = null, revision = null, slug = '';
  let step = 0, visited = 0, editing = false, slugEdited = false, busy = false;
  let built = false, verArchivadas = false;
  let esquema = {}, catalogoEn = null;
  let medios = [];
  let espacios = [], historial = [], codex = null, chat = [], chatOpen = false;
  let existingLanding = false, historialAbierto = false;
  const request = async (path, method = 'GET', body) => {
    const headers = { 'content-type': 'application/json' };
    if (!opciones.api) {
      const { data: { session } } = await sb.auth.getSession();
      headers.authorization = `Bearer ${session?.access_token}`;
    }
    const response = await transport('/api/admin/builder' + path, {
      method, headers, ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || data.salida || 'No se pudo completar la acción');
    return data;
  };
  const notify = (message, error = false) => {
    const el = root.querySelector('[data-message]');
    if (el) { el.textContent = message; el.dataset.error = String(error); el.hidden = !message; }
  };
  request('/esquema').then(data => { esquema = data; if (editing) render(); }).catch(() => {});
  const aliasesEsquema = { problema:'pains', 'como-funciona':'pasos', escala:'bloque-propio', fases:'fases-rutas', ilustraciones:'galeria', contenido:'capitulos', bonos:'oferta', announce:'masthead' };
  const specSeccion = tipo => esquema[aliasesEsquema[tipo] || tipo];
  function inicial(spec) {
    if (!spec) return '';
    if (spec.tipo === 'objeto') return Object.fromEntries(Object.entries(spec.campos).map(([k,v]) => [k,inicial(v)]));
    return structuredClone(spec.inicial);
  }
  function specPath(path) {
    const parts = path.slice(2).replace(/\[(\d+)\]/g, '.$1').split('.');
    if (parts[0] === 'legales' && parts[2] === 'secciones') return {tipo:'lista', item:{tipo:'objeto',campos:{titulo:{tipo:'texto',inicial:'',etiqueta:'Título'},texto:{tipo:'texto',inicial:'',etiqueta:'Texto'}}}};
    if (parts[0] !== 'secciones') return null;
    let spec = { tipo:'objeto', campos:specSeccion(producto.secciones[Number(parts[1])]?.tipo)?.campos || {} };
    for (const part of parts.slice(2)) spec = /^\d+$/.test(part) ? spec?.item : spec?.campos?.[part];
    return spec;
  }
  function completar(value, spec) {
    if (!spec || spec.tipo !== 'objeto') return value;
    const result = {...value};
    for (const [key,child] of Object.entries(spec.campos)) {
      if (!(key in result)) result[key] = inicial(child);
      else if (child.tipo === 'objeto' && result[key] && typeof result[key] === 'object') result[key] = completar(result[key],child);
      else if (child.tipo === 'lista' && Array.isArray(result[key])) result[key] = result[key].map(x => completar(x,child.item));
    }
    return result;
  }
  function faltantes() {
    const errors = [];
    function check(v,spec,path) {
      if (!spec) return;
      const empty = v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
      if (empty) { if (spec.obligatorio) errors.push(path + ': ' + spec.etiqueta); return; }
      if (spec.tipo === 'objeto' && typeof v === 'object') { if (spec.requiereUno && !spec.requiereUno.some(k => typeof v[k] === 'string' && v[k].trim())) errors.push(path + ': título o texto'); for (const [k,f] of Object.entries(spec.campos)) check(v[k],f,path); }
      if (spec.tipo === 'lista' && Array.isArray(v)) v.forEach((x,i) => check(x,spec.item,path + ' · elemento ' + (i+1)));
    }
    producto.secciones.forEach((s,i) => { const spec=specSeccion(s.tipo); if (spec && s.activa !== false) for (const [k,f] of Object.entries(spec.campos)) check(s[k],f,'Sección '+(i+1)+' ('+spec.nombre+')'); if (s.activa !== false && s.accion === 'enlace' && s.boton && !/^(https?:|mailto:|tel:|\/|#)/i.test(s.url||'')) errors.push('Sección '+(i+1)+': enlace válido'); });
    return errors;
  }
  const normalize = () => {
    ficha.entrega ||= producto?.entrega || {principal:[]};
    ficha.entrega.principal ||= [];
    ficha.colores = { ...COLORS, ...ficha.colores };
    for (const key of Object.keys(COLORS)) {
      if (!safeColor(ficha.colores[key])) ficha.colores[key] = COLORS[key];
    }
    ficha.bonos ||= [];
    ficha.bonos = ficha.bonos.map((b, i) => ({ ...b, id: b.id || 'bono-' + (i + 1), nombre: b.nombre || b.name || '', descripcion: b.descripcion || '', imagen: b.imagen || '', tipo: b.tipo || 'incluido', activo: b.activo !== false, valor: b.valor || b.value || {CLP:b.CLP || 0, USD:b.USD || 0}, precioAnterior: b.precioAnterior, precio: b.precio || {CLP:0, USD:0}, entrega: Array.isArray(b.entrega) ? b.entrega : [] }));
    ficha.imagenes ||= [];
    ficha.precios ||= { CLP: {}, USD: {} };
    ficha.precios.CLP ||= {};
    ficha.precios.USD ||= {};
  };
  const field = (name, label, value, placeholder, help, type = 'text') => `
    <label class="builder-field"><span>${label}</span>
      <input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}">
      <small>${help}</small></label>`;
  const area = (name, label, value, placeholder, help) => `
    <label class="builder-field"><span>${label}</span>
      <textarea name="${name}" rows="4" placeholder="${esc(placeholder)}">${esc(value)}</textarea>
      <small>${help}</small></label>`;
  const options = (values, selected) => values.map(v => `<option ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const imageUrl = path => `/l/${encodeURIComponent(slug || ficha.slug || '')}/${path}`;
  const mediumValue = value => typeof value === 'string' ? value : value?.ruta || '';
  const imageSelector = (name, selected, extra = '') => {
    const current = mediumValue(selected);
    const available = [...medios, ...(ficha.imagenes || []).filter(x => typeof x === 'string' && !medios.some(m => m.ruta === x)).map(ruta => ({ruta,tipo:'imagen'}))];
    if (current && !available.some(m => m.ruta === current)) available.push(typeof selected === 'object' ? selected : {ruta:current,tipo:/\.(mp4|webm)$/i.test(current) ? 'video' : 'imagen'});
    const groups = ['imagen','video'].map(tipo => '<optgroup label="' + (tipo === 'imagen' ? 'Imágenes' : 'Videos') + '">' + available.filter(m => m.tipo === tipo).map(m => '<option value="' + esc(m.ruta) + '" ' + (m.ruta === current ? 'selected' : '') + '>' + esc(m.ruta.split('/').pop()) + '</option>').join('') + '</optgroup>').join('');
    const selectedMedium = available.find(m => m.ruta === current);
    return `<div class="medium-picker"><div class="medium-tabs" role="group" aria-label="Tipo de medio"><button type="button" data-medium-tab="imagen">Imágenes</button><button type="button" data-medium-tab="video">Videos</button></div><select name="${esc(name)}" ${extra} data-medium-select><option value="">Sin medio</option>${groups}</select><label class="b-secondary medium-drop">Subir o arrastrar medio<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime" data-medium-upload></label>${selectedMedium?.poster || (selectedMedium?.tipo === 'imagen' && current) ? `<img class="bonus-thumb" src="${esc(imageUrl(selectedMedium.poster || current))}" alt="Vista previa">` : ''}${selectedMedium?.tipo === 'video' ? `<label>Reproducción <select data-medium-controls><option value="false" ${!selected?.controles?'selected':''}>Como GIF (en bucle, sin sonido)</option><option value="true" ${selected?.controles?'selected':''}>Video con controles y sonido</option></select></label>` : ''}</div>`;
  };
  const selectedMedium = (ruta, old) => { const found = medios.find(m => m.ruta === ruta); return found?.tipo === 'video' ? {ruta:found.ruta,tipo:'video',poster:found.poster,...(typeof old === 'object' && old.alt != null ? {alt:old.alt} : {}),controles:typeof old === 'object' ? !!old.controles : false} : ruta; };
  const thumbnails = () => ficha.imagenes.map(path => `<figure><img src="${esc(imageUrl(path))}" alt="Imagen subida"><figcaption>${esc(path.split('/').pop())}</figcaption></figure>`).join('');
  function productStep() {
    return `<h2>Cuéntanos sobre tu producto</h2><p class="builder-intro">Estos datos serán la base de tu landing.</p>
      ${field('nombre', 'Nombre del producto', ficha.nombre, 'Guía para cultivar en casa', 'El nombre que reconocerán tus clientes.')}
      ${field('slug', 'Dirección de la landing', ficha.slug, 'guia-para-cultivar', 'Puedes editar esta dirección antes de guardar.')}
      ${field('url', 'Dirección pública (cuando esté publicada)', ficha.url, 'https://ejemplo.com/', 'Se usa para crear enlaces de anuncios.')}
      <p class="slug-preview" data-slug-preview></p>
      ${area('queEs', '¿Qué es?', ficha.queEs, 'Una guía digital con ejercicios prácticos', 'Describe el producto en una o dos frases.')}
      ${area('paraQuien', '¿Para quién es?', ficha.paraQuien, 'Personas que quieren empezar desde cero', 'Piensa en la persona a la que quieres ayudar.')}
      ${area('problema', '¿Qué problema resuelve?', ficha.problema, 'No saber por dónde empezar', 'Cuenta qué dificultad tiene tu cliente.')}
      ${area('comoFunciona', '¿Cómo funciona o qué incluye?', ficha.comoFunciona, 'Incluye cinco módulos y una guía descargable', 'Explica qué recibirá la persona.')}
      ${field('autor', 'Autor o seudónimo', ficha.autor, 'María Rojas', 'El nombre que aparecerá en la landing.')}
      <label class="builder-field"><span>Tono</span><select name="tono">${options(['cercano', 'directo', 'sobrio', 'cálido'], ficha.tono || 'cercano')}</select><small>El estilo con el que quieres hablar a tus clientes.</small></label>
      <label class="builder-field"><span>País principal</span><select name="pais">${options(['Chile', 'México', 'Colombia', 'Perú', 'Argentina', 'Otro'], ficha.pais || 'Chile')}</select><small>El mercado al que te diriges.</small></label>`;
  }
  function deliveryList(key, entries) {
    const principal = key === 'principal';
    const titulo = principal ? 'Producto final: lo que recibe quien compra' : 'Qué recibe el cliente con este bono';
    const ayuda = principal
      ? 'Sube aquí el archivo que la persona descarga después de pagar (PDF, ZIP, audio, video). También puedes poner un enlace. Queda guardado en privado: solo lo puede bajar quien pagó.'
      : 'Sube el archivo de este bono o pon un enlace. Si el bono no entrega nada aparte, déjalo vacío.';
    const lista = entries.length
      ? `<ul class="entrega-lista">${entries.map((e,i)=>`<li><span><strong>${esc(e.nombre)}</strong><small>${e.tipo === 'archivo' ? 'Archivo subido' : 'Enlace: ' + esc(e.url || '')}</small></span><button type="button" class="link" data-del-remove="${key}" data-index="${i}">Quitar</button></li>`).join('')}</ul>`
      : (principal ? '<p class="entrega-vacia" role="status">Todavía no has subido el producto. Si alguien compra ahora, no recibirá ningún archivo.</p>' : '');
    return `<section class="entrega${principal ? ' entrega--principal' : ''}" data-entrega="${key}"><h3>${titulo}</h3><p>${ayuda}</p>${lista}
      <div class="entrega-acciones"><label class="${principal ? 'b-primary' : 'b-secondary'}">Subir archivo<input type="file" data-del-upload="${key}" hidden></label><button type="button" class="b-secondary" data-del-link="${key}">Agregar enlace</button><small>Hasta 50 MB por archivo.</small></div></section>`;
  }
  const deliveryEntries = key => key === 'principal' ? ficha.entrega.principal : ficha.bonos[Number(key)].entrega;
  function pricesStep() {
    const p = ficha.precios;
    return `<h2>Precios y bonos</h2><p class="builder-intro">Indica el precio de venta y, si corresponde, el precio anterior.</p>
      ${field('clp', 'Precio CLP', money(p.CLP.price), '$14.990', 'Precio de venta en pesos chilenos.')}
      ${field('clpT', 'Precio anterior CLP', money(p.CLP.compare_at), '$19.990', 'Se mostrará tachado junto al precio de venta.')}
      <p class="saving" data-saving></p>
      ${field('usd', 'Precio USD', dollars(p.USD.price), '17.50', 'Precio de venta en dólares.')}
      ${field('usdT', 'Precio anterior USD', dollars(p.USD.compare_at), '23.00', 'Precio anterior en dólares.')}
      ${field('dias', 'Garantía en días', ficha.garantia?.dias, '30', 'Cuántos días dura la garantía.', 'number')}
      ${deliveryList('principal', ficha.entrega.principal)}
      <div class="builder-subhead"><div><h3>Bonos</h3><p>Configura bonos incluidos y adicionales de pago.</p></div><button class="b-secondary" type="button" data-add-bono>Agregar bono</button></div>
      <div class="bonus-list">${ficha.bonos.map((b, i) => `<article class="bonus" data-bono="${i}"><div class="bonus-head"><strong>Bono ${i + 1}</strong><button class="b-link" type="button" data-move-bono="-1" data-index="${i}">↑</button><button class="b-link" type="button" data-move-bono="1" data-index="${i}">↓</button><button class="b-link" type="button" data-remove-bono="${i}">Quitar</button></div>
        ${field('bonusName', 'Nombre', b.nombre, 'Guía complementaria', '')}
        ${field('bonusDescription', 'Descripción corta', b.descripcion, '', '')}
        <label class="builder-field"><span>Imagen</span>${imageSelector('bonusImage', b.imagen)}</label>
        <label class="builder-field"><span>Tipo</span><select name="bonusType"><option value="incluido" ${b.tipo === 'incluido' ? 'selected' : ''}>Incluido gratis</option><option value="adicional" ${b.tipo === 'adicional' ? 'selected' : ''}>Adicional de pago</option></select></label>
        <label class="check-field"><input name="bonusActive" type="checkbox" ${b.activo ? 'checked' : ''}> Activo</label>
        ${field('bonusCLP', 'Valor de referencia CLP', money(b.valor.CLP), '$5.000', '')}
        ${field('bonusUSD', 'Valor de referencia USD', dollars(b.valor.USD), '5.00', '')}
        ${b.tipo === 'adicional' ? field('bonusPriceCLP', 'Precio CLP', money(b.precio.CLP), '$5.000', '') + field('bonusPriceUSD', 'Precio USD', dollars(b.precio.USD), '5.00', '') : ''}
        ${deliveryList(String(i), b.entrega)}</article>`).join('')}</div>`;
  }
  function styleStep() {
    const colors = Object.entries(ficha.colores).filter(([k]) => k in COLORS);
    return `<h2>Estilo de tu landing</h2><p class="builder-intro">Elige una paleta y una fuente. Podrás ajustar cada color.</p>
      <div class="palette-grid">${Object.entries(PALETTES).map(([name, values]) => `<button type="button" class="palette" data-palette="${name}" aria-pressed="${values.every((v, i) => v.toLowerCase() === Object.values(ficha.colores)[i]?.toLowerCase())}"><span class="swatches">${values.map(v => `<i style="background:${v}"></i>`).join('')}</span><strong>${name}</strong></button>`).join('')}</div>
      <details class="custom-colors"><summary>Personalizar colores</summary><div class="color-list">${colors.map(([key, value], i) => `<label class="color-row"><span>${COLOR_LABELS[i]}</span><input type="color" data-color="${key}" value="${value}"><input type="text" data-hex="${key}" value="${value}" maxlength="7" aria-label="Código hexadecimal de ${COLOR_LABELS[i]}"></label>`).join('')}</div></details>
      <label class="builder-field"><span>Fuente</span><select name="fuente">${options([...new Set([ficha.fuentes?.[0], 'Bricolage Grotesque', 'Inter', 'Montserrat', 'Lato', 'Roboto'].filter(Boolean))], ficha.fuentes?.[0] || 'Bricolage Grotesque')}</select><small>Así se verá el texto de tu landing.</small></label>
      <p class="font-sample" data-font-sample>Una buena idea merece una gran presentación.</p>
      <h3>Imágenes de la landing</h3><p data-progress-text role="status">${busy ? 'Trabajo en curso…' : 'Elige un medio para cada espacio. Imágenes hasta 10 MB, GIF hasta 25 MB y videos hasta 80 MB.'}</p>${espacios.length ? espacios.map((slot, i) => `<article class="image-slot"><div><h3>${esc(SECTIONS[slot.section] || 'Imagen')} ${esc(slot.nombre)}</h3><p>Ilustra ${esc((SECTIONS[slot.section] || 'esta sección').toLowerCase())} y acompaña su contenido. Tamaño recomendado: ${slot.section === 'hero' || slot.section === 'cierre' ? '1600 × 900' : '1200 × 1200'} px.</p>${slot.actual ? `<img class="slot-thumb" src="${esc(imageUrl(typeof slot.actual === "object" ? slot.actual.poster || slot.actual.ruta : slot.actual))}" alt="Imagen actual">` : '<p>Sin imagen asignada</p>'}</div><label class="builder-field"><span>Elegir de las subidas</span>${imageSelector('', slot.actual, `data-slot-select="${i}"`)}</label><details><summary>Crear con IA</summary><label class="builder-field"><span>Descripción de la imagen</span><textarea data-image-prompt="${i}" rows="3">${esc(`Imagen para ${SECTIONS[slot.section] || 'la sección'} ${slot.nombre} de ${ficha.nombre}. ${ficha.queEs || ''} Estilo ${ficha.tono || 'cercano'}, acorde con la paleta de la landing.`)}</textarea></label><button type="button" class="b-secondary" data-generate-image="${i}" ${busy ? 'disabled' : ''}>Crear con IA</button></details></article>`).join('') : '<p>Primero crea los textos para ver los espacios de imagen.</p>'}`;
  }
  function limitFor(key, section, path) {
    if (key === 'titulo') return path.includes('[') && !/^\$\.secciones\[\d+\]\.titulo$/.test(path) ? 45 : section === 'hero' ? 32 : 55;
    if (key === 'bajada') return 160;
    if (key === 'respuesta') return 500;
    if (key === 'texto' && /\]\./.test(path.replace(/^\$\.secciones\[\d+\]/, ''))) return 220;
    return null;
  }
  const labelFor = key => LABELS[key] || key.replace(/([a-záéíóúñ])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  function draw(value, path, key, section) {
    const spec = specPath(path);
    const label = spec?.etiqueta || labelFor(key);
    if (spec?.tipo === 'opciones') return `<label class="builder-field"><span>${esc(label)}</span><select data-path="${esc(path)}">${spec.opciones.map(v => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(v || 'Predeterminado')}</option>`).join('')}</select></label>`;
    if (Array.isArray(value)) {
      const itemLabel = spec?.item?.etiqueta || 'Ítem';
      return `<fieldset class="editor-group"><legend>${esc(label)}</legend>${value.map((v, i) => `<div class="editor-item">${v && typeof v === 'object' ? `<strong>${esc(itemLabel)} ${i + 1}</strong>` : ''}${draw(v, `${path}[${i}]`, key, section)}<div class="editor-actions"><button type="button" class="b-secondary" data-array="${esc(path)}" data-action="up" data-index="${i}" aria-label="Subir ${esc(itemLabel)}">↑</button><button type="button" class="b-secondary" data-array="${esc(path)}" data-action="down" data-index="${i}" aria-label="Bajar ${esc(itemLabel)}">↓</button><button type="button" class="b-secondary" data-array="${esc(path)}" data-action="remove" data-index="${i}">Quitar</button></div></div>`).join('')}<button type="button" class="b-secondary" data-array="${esc(path)}" data-action="add">Agregar ${esc(itemLabel)}</button></fieldset>`;
    }
    if (value && typeof value === 'object' && !['imagen','video','poster'].includes(key)) return Object.entries(value).map(([k, v]) => draw(v, `${path}.${k}`, k, section)).join('');
    if (typeof value === 'boolean') return `<label class="check-field"><input type="checkbox" data-path="${esc(path)}" ${value ? 'checked' : ''}> ${esc(label)}</label>`;
    const limit = limitFor(key, section, path);
    const warnings = (revision?.avisos || []).filter(w => w.path === path).map(w => `<small class="review-warning">${esc(w.problema)}${w.sugerencia ? ' · ' + esc(w.sugerencia) : ''}</small>`).join('');
    if (spec?.tipo === 'medio' || key === 'imagen' || key === 'poster' || key === 'video') return `<label class="builder-field"><span>${esc(label)}</span>${imageSelector('', value, `data-path="${esc(path)}"`)}</label>`;
    const control = typeof value === 'string' && (value.length > 80 || ['texto', 'bajada', 'respuesta'].includes(key))
      ? `<textarea rows="4" data-path="${esc(path)}">${esc(value)}</textarea>`
      : `<input data-path="${esc(path)}" type="${typeof value === 'number' ? 'number' : 'text'}" ${typeof value === 'number' ? 'step="any"' : ''} value="${esc(value)}">`;
    return `<label class="builder-field"><span>${esc(label)}</span>${control}${typeof value === 'string' ? `<small data-count>${value.length}${limit ? ' / ' + limit + ' caracteres recomendados' : ' caracteres'}</small>` : ''}${warnings}</label>`;
  }
  function tarjetaSeccion(s,i) {
    const spec=specSeccion(s.tipo), fija=spec?.fija;
    const catalogo=catalogoEn===i ? `<div class="section-catalog">${Object.entries(esquema).filter(([k,x])=>!k.startsWith('_') && !x.fija).map(([tipo,x])=>`<button type="button" data-insert-section="${esc(tipo)}" data-after="${i}"><span class="catalog-thumb" aria-hidden="true"></span><strong>${esc(x.nombre)}</strong><small>${esc(x.descripcion)}</small></button>`).join('')}</div>` : '';
    return `<details class="editor-card"><summary>${esc(spec?.nombre || SECTIONS[s.tipo] || 'Sección adicional')}${fija ? ' · Posición fija' : ''}</summary><div class="editor-body"><div class="editor-toolbar"><label class="check-field"><input type="checkbox" data-active="${i}" ${s.activa !== false ? 'checked' : ''}> Activa</label><button type="button" class="b-secondary" data-section="${i}" data-move="-1" ${fija?'disabled':''}>↑</button><button type="button" class="b-secondary" data-section="${i}" data-move="1" ${fija?'disabled':''}>↓</button><button type="button" class="b-secondary" data-duplicate="${i}" ${fija?'disabled':''}>Duplicar</button><button type="button" class="b-secondary" data-delete-section="${i}">Eliminar</button><button type="button" class="b-secondary" data-catalog="${i}">Agregar sección debajo</button><button type="button" class="b-secondary" data-rewrite="${i}" ${busy?'disabled':''}>Reescribir con IA</button></div>${fija ? '<p>Posición fija: esta sección ocupa un lugar reservado y no se puede mover ni duplicar.</p>' : ''}${s.tipo==='testimonios' ? '<p role="note"><strong>Usa solo testimonios reales con permiso. No inventes opiniones.</strong></p>' : ''}${catalogo}${Object.entries(s).filter(([k])=>k!=='tipo' && k!=='activa').map(([k,v])=>draw(v,`$.secciones[${i}].${k}`,k,s.tipo)).join('')}</div></details>`;
  }
  function textsStep() {
    if (producto) { producto.seguimiento ||= {}; for (const k of ['meta','google','tiktok']) producto.seguimiento[k] = {...(k==='google'?{id:'',conversionLabel:'',activo:false}:{pixelId:'',activo:false}),...producto.seguimiento[k]}; producto.api ||= {base:''}; producto.meta ||= {}; producto.meta.og ||= {}; producto.meta.og.imagen ||= ''; producto.meta.favicon ||= ''; producto.meta.og.title ||= ''; producto.meta.og.description ||= ''; }
    const note = revision ? `<div class="review-note">Revisión: <strong>${esc(revision.nota)}/100</strong> · ${(revision.avisos || []).length} avisos</div>` : '';
    const sections = producto?.secciones || [];
    if (producto && esquema._paginas) { producto.legales ||= structuredClone(esquema._paginas.legales.inicial); producto.paginas ||= {}; for (const [k,v] of Object.entries(esquema._paginas.paginas.inicial)) producto.paginas[k] = {...structuredClone(v),...producto.paginas[k]}; }
    const pending = ['nombre','rut','domicilio','correo'].filter(k => !producto?.vendedor?.[k] || /^\[.*\]$/.test(producto.vendedor[k].trim()));
    const variables = ['vendedor.nombre','vendedor.rut','vendedor.domicilio','vendedor.correo','producto.nombre','garantia.dias','fecha'];
    const legalCards = producto?.legales ? '<details class="editor-card"><summary>Páginas legales</summary><div class="editor-body">'+(pending.length ? '<p role="note">Faltan datos del vendedor: '+pending.map(esc).join(', ')+'.</p>' : '')+'<p>Variables disponibles: selecciona un campo y pulsa una variable para insertarla.</p>'+variables.map(v=>'<button type="button" class="b-secondary" data-variable="'+esc(v)+'">{{'+esc(v)+'}}</button>').join('')+Object.entries(producto.legales).map(([k,v])=>'<details class="editor-card"><summary>'+esc(({terminos:'Términos',privacidad:'Privacidad',garantia:'Garantía'})[k]||k)+'</summary><div class="editor-body">'+draw(v,'$.legales.'+k,k,'')+'<a target="_blank" rel="noopener" href="/l/'+esc(slug)+'/legal/'+esc(k)+'.html">Ver página</a></div></details>').join('')+'</div></details>' : '';
    const pagesCards = producto?.paginas ? '<details class="editor-card"><summary>Páginas después de la compra</summary><div class="editor-body">'+Object.entries(producto.paginas).map(([k,v])=>'<details class="editor-card"><summary>'+esc(({gracias:'Gracias',acceso:'Acceso',pagoDemo:'Pago de prueba'})[k]||k)+'</summary><div class="editor-body">'+draw(v,'$.paginas.'+k,k,'')+(({gracias:['pagado','transferencia','pendiente','rechazado','no-encontrada'],acceso:['valido','invalido'],pagoDemo:['pendiente','no-encontrada']})[k]||[]).map(state=>'<a target="_blank" rel="noopener" href="/l/'+esc(slug)+'/'+(k==='pagoDemo'?'pago-demo':esc(k))+'.html?vista='+state+'">Ver '+state+'</a> ').join('')+'</div></details>').join('')+'</div></details>' : '';
    if (producto && !producto.correos && esquema._correos) producto.correos = structuredClone(esquema._correos.inicial);
    const emailCards = producto?.correos ? `<details class="editor-card"><summary>Correos al cliente</summary><div class="editor-body"><p>Selecciona un campo e inserta una variable:</p>${['nombre','producto','orden','total','enlace','banco','soporte'].map(v=>`<button type="button" data-email-variable="${v}">{{${v}}}</button>`).join(' ')}${Object.entries(producto.correos).map(([k,v])=>`<details><summary>${esc(k)}</summary>${draw(v,'$.correos.'+k,k,'')}<button type="button" data-email-preview="${esc(k)}">Vista previa</button> <button type="button" data-email-test="${esc(k)}">Enviarme una prueba</button><iframe title="Vista previa del correo" sandbox data-email-frame="${esc(k)}" style="width:100%;height:400px;border:1px solid #ccc"></iframe></details>`).join('')}</div></details>` : '';
    sections.forEach((s,i) => { const spec=specSeccion(s.tipo); if(spec) sections[i]=completar(s,{tipo:'objeto',campos:spec.campos}); });
    return `<h2>Textos de tu landing</h2><p class="builder-intro">La IA prepara un primer borrador que puedes revisar y editar.</p>
      <div class="write-bar"><button type="button" class="b-primary" data-write ${busy ? 'disabled' : ''}>Escribir textos con IA</button><span>Tarda 2–3 minutos.</span></div><p class="job-progress" data-progress ${busy ? '' : 'hidden'}><span class="spinner"></span><span data-progress-text>Preparando</span></p>${note}
      ${producto ? `<div class="section-list">${['textos', 'vendedor'].filter(k => producto[k]).map(k => `<details class="editor-card"><summary>${k === 'textos' ? 'Textos generales' : 'Datos legales del vendedor'}</summary><div class="editor-body">${draw(producto[k], `$.${k}`, k, '')}</div></details>`).join('')}${producto ? `<details class="editor-card" open><summary>Al compartir y buscadores</summary><div class="editor-body">${draw(producto.meta.title || '', '$.meta.title', 'title', '')}${draw(producto.meta.description || '', '$.meta.description', 'description', '')}<label class="builder-field"><span>Imagen para compartir (1200 × 630 px)</span>${imageSelector('', producto.meta.og.imagen, 'data-path="$.meta.og.imagen"')}</label>${draw(producto.meta.og.title, '$.meta.og.title', 'title', '')}${draw(producto.meta.og.description, '$.meta.og.description', 'description', '')}<p>Los campos de redes vacíos usan el título y la descripción de la página. Si no eliges imagen, se usa la portada.</p><label class="builder-field"><span>Favicon (imagen cuadrada)</span>${imageSelector('', producto.meta.favicon, 'data-path="$.meta.favicon"')}</label><div class="share-preview" data-share-preview>${(() => { const img=producto.meta.og.imagen || producto.secciones.find(x=>x.tipo==='hero')?.imagen; const ruta=typeof img==='object' ? img.poster || img.ruta : img; return (ruta ? '<img src="'+esc(imageUrl(ruta))+'" alt="">' : '')+'<strong>'+esc(producto.meta.og.title || producto.meta.title || producto.nombre)+'</strong><p>'+esc(producto.meta.og.description || producto.meta.description || '')+'</p><small>'+esc(ficha.url || 'Dirección de la landing')+'</small>'; })()}</div></div></details>` : ''}${legalCards}${pagesCards}<details class="editor-card"><summary>Seguimiento de anuncios</summary><div class="editor-body">${[['meta','Meta','Lo encuentras en el Administrador de eventos de Meta → tu píxel'],['google','Google','Lo encuentras en Google Analytics o Google Ads → etiqueta de Google'],['tiktok','TikTok','Lo encuentras en TikTok Events Manager → tu píxel']].map(([key,label,help]) => '<h3>'+label+'</h3><p>'+help+'</p>'+draw(producto.seguimiento[key], '$.seguimiento.'+key,key,'')).join('')}<a class="b-secondary" target="_blank" rel="noopener" href="/l/${esc(slug)}/?debug_pixeles=1">Ver eventos</a><p>Guarda los textos para aplicar los cambios antes de abrir la landing.</p></div></details>${sections.map(tarjetaSeccion).join('')}
      ${emailCards}<details class="editor-card"><summary>Avanzado</summary><div class="editor-body">${Object.entries(producto).filter(([k]) => !['secciones', 'slug', 'plantilla', 'bonos', 'precios', 'textos', 'vendedor', 'legales', 'paginas', 'meta','correos','entrega','seguimiento'].includes(k)).map(([k, v]) => `<div class="advanced-group"><h3>${esc(labelFor(k))}</h3>${draw(v, `$.${k}`, k, '')}</div>`).join('')}</div></details></div><button class="b-secondary save-texts" type="button" data-save-product>Guardar textos</button>` : '<p class="empty-state">Todavía no hay textos. Completa la ficha y crea el primer borrador.</p>'}`;
  }
  function buildStep() {
    return `<h2>Construir y ver</h2><p class="builder-intro">Genera la landing y revisa cómo se ve antes de compartirla.</p><div class="build-actions"><button class="b-primary" type="button" data-build>Construir landing</button><button class="b-secondary" type="button" data-register>Actualizar precios y bonos en la base de datos</button></div><div class="preview-head"><div class="seg" role="group" aria-label="Tamaño de vista previa"><button type="button" data-width="mobile" aria-pressed="true">Celular</button><button type="button" data-width="desktop" aria-pressed="false">Escritorio</button></div><a href="/l/${esc(slug)}/" target="_blank" rel="noopener">Abrir en pestaña nueva ↗</a></div><div class="preview-frame"><iframe data-preview title="Vista previa de la landing" src="/l/${esc(slug)}/?t=${Date.now()}"></iframe></div>`;
  }
  function render() {
    normalize();
    if (!editing) { list(); return; }
    root.innerHTML = `${codexStatus()}<div class="builder-top"><button class="b-link" type="button" data-list>← Mis landings</button><span>${esc(ficha.nombre || 'Nueva landing')}</span><button type="button" class="b-secondary" data-history>Historial</button></div>${historialAbierto ? `<section class="editor-card"><h2>Historial de versiones</h2>${historial.length ? historial.map(v => `<article class="editor-body"><strong>${esc(new Date(v.fecha).toLocaleString('es-CL'))} · ${esc(v.origen)}</strong><p>${esc((v.resumen || []).join(', ') || 'Sin cambios de campos')}</p><button type="button" class="b-secondary" data-restore="${esc(v.id)}">Restaurar esta versión</button></article>`).join('') : '<p>Aún no hay versiones.</p>'}</section>` : ''}<nav class="steps" aria-label="Pasos del asistente">${STEPS.map((name, i) => `<button type="button" data-step="${i}" ${i > visited ? 'disabled' : ''} ${i === step ? 'aria-current="step"' : ''}><span>${i + 1}</span>${name}</button>`).join('')}</nav><p class="builder-message" data-message role="status" hidden></p><div class="builder-content ${step === 3 || step === 4 ? 'builder-content--wide' : ''}">${[productStep, pricesStep, styleStep, textsStep, buildStep][step]()}</div><div class="builder-footer"><button class="b-secondary" type="button" data-back ${step === 0 ? 'disabled' : ''}>Atrás</button>${step < 4 ? '<button class="b-primary" type="button" data-next>Siguiente</button>' : ''}</div>${chatView()}`;
    updateLive();
  }
  function codexStatus() {
    const names = {codex:'Codex en este computador', openai:'OpenAI (API)', anthropic:'Claude (API)', deepseek:'DeepSeek (API)', minimax:'MiniMax (API)', compatible:'Proveedor compatible (API)'};
    const label = !codex ? 'Comprobando IA…' : 'IA: ' + (names[codex.proveedor] || 'No disponible') + (names[codex.proveedor] ? ' ✓' : '');
    return '<div class="codex-status"><strong>' + esc(label) + '</strong> <button type="button" class="b-link" data-open-config>Configuración</button></div>';
  }
  function chatView() {
    const suggestions = ['Haz el titular más directo', 'Agrega una pregunta frecuente', 'Cambia los colores a algo más cálido', 'Crea la imagen de portada'];
    return `<button type="button" class="b-primary chat-float" data-chat-open>Pedir cambios a la IA</button>${chatOpen ? `<aside class="chat-panel" role="dialog" aria-label="Pedir cambios a la IA"><header><strong>Pedir cambios a la IA</strong><button type="button" class="b-link" data-chat-close aria-label="Cerrar chat">✕</button></header><div class="chat-messages" aria-live="polite">${chat.length ? chat.map((m, i) => `<div class="chat-message ${m.rol === 'usuario' ? 'chat-user' : ''}"><strong>${m.rol === 'usuario' ? 'Tú' : 'IA'}</strong><p>${esc(m.texto)}</p>${m.rol === 'ia' && !m.deshecho && i === chat.length - 1 ? `<div class="chat-actions"><button type="button" class="b-secondary" data-chat-preview>Ver cambios</button><button type="button" class="b-secondary" data-undo ${busy || !historial.length ? 'disabled' : ''}>Deshacer</button></div>` : ''}</div>`).join('') : `<p>¿Qué te gustaría cambiar?</p><div class="chat-chips">${suggestions.map(x => `<button type="button" class="b-secondary" data-chat-chip="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}${busy ? '<p role="status">Trabajando…</p>' : ''}</div><div class="chat-compose"><label class="vh" for="chat-input">Tu mensaje</label><textarea id="chat-input" data-chat-input rows="3" placeholder="Escribe los cambios que quieres pedir" ${busy ? 'disabled' : ''}></textarea><button type="button" class="b-primary" data-chat-send ${busy ? 'disabled' : ''}>Enviar</button><small>Enter para enviar · Shift+Enter para nueva línea</small></div></aside>` : ''}`;
  }
  function adsForm(s, product) {
    const publicUrl = product?.url || product?.dominio || '';
    return `<details class="ads-form" data-ads data-base="${esc(publicUrl)}" data-slug="${esc(s)}"><summary>Enlaces para anuncios</summary><label class="builder-field"><span>Plataforma</span><select data-ad-platform><option value="facebook|paid_social">Facebook/Instagram</option><option value="google|cpc">Google</option><option value="tiktok|paid_social">TikTok</option><option value="correo|email">Correo</option><option value="whatsapp|social">WhatsApp</option><option value="otro|referral">Otro</option></select></label><label class="builder-field"><span>Nombre de campaña</span><input data-ad-campaign></label><label class="builder-field"><span>Nombre del anuncio (opcional)</span><input data-ad-content></label><button type="button" class="b-secondary" data-ad-generate>Generar enlace</button><label class="builder-field"><span>Enlace</span><input data-ad-result readonly></label><button type="button" class="b-secondary" data-ad-copy>Copiar</button><p>Pega este enlace en tu anuncio. Facebook y Google además agregan su propio código (fbclid/gclid) y el sistema lo detecta solo.</p></details>`;
  }
  async function list() {
    root.innerHTML = `${codexStatus()}<div class="list-head"><div><h1>Mis landings</h1><p>Gestiona y edita tus páginas de venta.</p></div><div><button class="b-secondary" type="button" data-show-archive>${verArchivadas ? 'Ver activas' : 'Ver archivadas'}</button> <button class="b-primary" type="button" data-new>Nueva landing</button></div></div><p class="builder-message" data-message role="status" hidden></p><div data-list-content>Cargando landings…</div>`;
    try {
      if (verArchivadas) { const data=await request('/archivadas'); const target=root.querySelector('[data-list-content]'); target.innerHTML=data.landings.length ? '<div class="landing-table"><table><thead><tr><th>Producto</th><th>Slug</th><th>Estado</th><th>Última modificación</th><th>Acciones</th></tr></thead><tbody>'+data.landings.map(x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.slug)+'</td><td>Archivada</td><td>'+esc(new Date(x.fecha).toLocaleString('es-CL'))+'</td><td><button type="button" class="b-secondary" data-unarchive="'+esc(x.id)+'">Restaurar</button> <button type="button" class="b-secondary" data-delete-archive="'+esc(x.id)+'" data-archive-slug="'+esc(x.slug)+'">Eliminar</button></td></tr>').join('')+'</tbody></table></div>' : '<p>No hay landings archivadas.</p>'; return; }
      const data = await request('/landings');
      const rows = await Promise.all(data.landings.map(async s => {
        try {
          const d = await request('/landing?slug=' + encodeURIComponent(s));
    medios = (await request('/medios?slug=' + encodeURIComponent(s))).medios;
          let exists = false;
          try { exists = (await fetch('/l/' + encodeURIComponent(s) + '/', { method: 'HEAD' })).ok; } catch {}
          const status = exists ? 'Construida' : d.producto ? 'Textos listos' : 'Ficha';
          return `<tr><td><strong>${esc(d.ficha?.nombre || d.producto?.nombre || s)}</strong>${adsForm(s, d.producto)}</td><td><span class="list-slug">${esc(s)}</span></td><td>${status}</td><td>${esc(new Date(d.modificado).toLocaleString('es-CL'))}</td><td><div class="row-actions"><a class="b-secondary" href="/l/${esc(s)}/" target="_blank" rel="noopener">Ver</a><button class="b-secondary" type="button" data-edit="${esc(s)}">Editar con la IA</button><button class="b-secondary" type="button" data-edit-form="${esc(s)}">Formularios</button><button class="b-secondary" type="button" data-copy-landing="${esc(s)}">Duplicar</button>${s !== 'metodo-temple' ? `<button class="b-secondary" type="button" data-archive="${esc(s)}">Archivar</button>` : ''}<button class="b-secondary" type="button" data-export="${esc(s)}">Exportar ZIP</button></div></td></tr>`;
        } catch { return `<tr><td>${esc(s)}</td><td>${esc(s)}</td><td>Ficha</td><td>Sin revisión</td><td><button class="b-secondary" type="button" data-edit="${esc(s)}">Editar con la IA</button><button class="b-secondary" type="button" data-edit-form="${esc(s)}">Formularios</button></td></tr>`; }
      }));
      const target = root.querySelector('[data-list-content]');
      if (target) target.innerHTML = rows.length ? `<div class="landing-table"><table><thead><tr><th>Producto</th><th>Slug</th><th>Estado</th><th>Última modificación</th><th><span class="vh">Acciones</span></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<div class="empty-state">Aún no tienes landings. Crea una para empezar.</div>';
    } catch (e) { notify(e.message.replace(/Codex/gi, 'IA'), true); }
  }
  function capture() {
    const get = name => root.querySelector(`[name="${name}"]`)?.value;
    if (step === 0) {
      for (const key of ['nombre', 'slug', 'url', 'queEs', 'paraQuien', 'problema', 'comoFunciona', 'autor', 'tono', 'pais']) ficha[key] = get(key) || '';
      ficha.plantilla = 'p4-infoproducto';
    }
    if (step === 1) {
      ficha.precios = { CLP: { price: number(get('clp')), compare_at: number(get('clpT')) }, USD: { price: cents(get('usd')), compare_at: cents(get('usdT')) } };
      ficha.garantia = { ...ficha.garantia, dias: Number(get('dias')) || 0 };
      ficha.bonos = [...root.querySelectorAll('[data-bono]')].map((el, i) => {
        const getBonus = name => el.querySelector('[name=' + name + ']');
        const b = { ...ficha.bonos[i], nombre: getBonus('bonusName').value, descripcion: getBonus('bonusDescription').value, imagen: selectedMedium(getBonus('bonusImage').value, ficha.bonos[i].imagen), tipo: getBonus('bonusType').value, activo: getBonus('bonusActive').checked, valor: { CLP: number(getBonus('bonusCLP').value), USD: cents(getBonus('bonusUSD').value) } };
        if (getBonus('bonusPriceCLP')) b.precio = { CLP: number(getBonus('bonusPriceCLP').value), USD: cents(getBonus('bonusPriceUSD').value) };
        return b;
      });
    }
    if (step === 2 && get('fuente') !== ficha.fuentes?.[0]) ficha.fuentes = [get('fuente'), ...(ficha.fuentes || []).slice(1)];
    slug = ficha.slug || slug;
  }
  async function saveFicha() {
    capture();
    if (!ficha.nombre || !ficha.slug) throw new Error('Completa el nombre y la dirección de la landing.');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ficha.slug)) throw new Error('La dirección solo puede contener letras minúsculas, números y guiones.');
    // Los precios se piden en el segundo paso; la API los exige al guardar.
    if (!ficha.precios.CLP.price || !ficha.precios.USD.price) {
      if (step === 0) return;
      throw new Error('Completa los precios de venta en CLP y USD.');
    }
    await request('/ficha', 'PUT', { slug, ficha, existingLanding });
    if (producto) {
      producto.precios = structuredClone(ficha.precios);
      producto.bonos = structuredClone(ficha.bonos);
      producto.entrega = structuredClone(ficha.entrega);
      producto.colores = structuredClone(ficha.colores);
      producto.fuentes = structuredClone(ficha.fuentes || producto.fuentes);
      producto.garantia = structuredClone(ficha.garantia || producto.garantia);
      producto.url = ficha.url || '';
    }
  }
  async function load(s) {
    const d = await request('/landing?slug=' + encodeURIComponent(s));
    ficha = d.ficha || { slug: s, nombre: d.producto?.nombre, precios: d.producto?.precios, bonos: d.producto?.bonos, imagenes: d.producto?.imagenes, garantia: d.producto?.garantia, colores: d.producto?.colores, fuentes: d.producto?.fuentes };
    producto = d.producto; ficha.entrega = producto?.entrega || ficha.entrega || {principal:[]}; if (producto?.bonos) ficha.bonos = structuredClone(producto.bonos); revision = d.revision; espacios = d.espacios || []; historial = d.historial || []; chat = d.chat || []; chatOpen = false; slug = s; existingLanding = true;
    editing = true; slugEdited = true; step = 0; visited = 4; built = false;
    render();
  }
  const getPath = path => path.slice(2).replace(/\[(\d+)\]/g, '.$1').split('.').reduce((v, k) => v[k], producto);
  const setPath = (path, value) => {
    const parts = path.slice(2).replace(/\[(\d+)\]/g, '.$1').split('.');
    const key = parts.pop();
    parts.reduce((v, k) => v[k], producto)[key] = value;
  };
  function updateLive() {
    const preview = root.querySelector('[data-slug-preview]');
    if (preview) preview.textContent = `${root.querySelector('[name=slug]').value || 'tu-landing'} → /l/${root.querySelector('[name=slug]').value || 'slug'}/`;
    const saving = root.querySelector('[data-saving]');
    if (saving) {
      const price = number(root.querySelector('[name=clp]').value);
      const old = number(root.querySelector('[name=clpT]').value);
      saving.textContent = old > price && price ? `Ahorro: ${money(old - price)} (${Math.round((old - price) / old * 100)}%)` : 'Agrega ambos precios para calcular el ahorro.';
    }
    const sample = root.querySelector('[data-font-sample]');
    if (sample) sample.style.fontFamily = `"${root.querySelector('[name=fuente]').value}", sans-serif`;
  }
  // Sube un archivo binario (producto final o imagen) con la sesión de la administradora.
  async function subirBinario(ruta, file) {
    const headers = { 'content-type': file.type || 'application/octet-stream' };
    if (!opciones.api) { const { data: { session } } = await sb.auth.getSession(); headers.authorization = `Bearer ${session?.access_token}`; }
    const response = await transport('/api/admin/builder' + ruta, { method: 'POST', headers, body: file });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'No se pudo subir el archivo');
    return data;
  }
  async function descargarZip(s) {
    const headers = {};
    if (!opciones.api) { const { data: { session } } = await sb.auth.getSession(); headers.authorization = 'Bearer ' + session?.access_token; }
    const response = await transport('/api/admin/builder/exportar?slug=' + encodeURIComponent(s), { headers });
    if (!response.ok) throw new Error((await response.json()).error || 'No se pudo exportar');
    const url = URL.createObjectURL(await response.blob()), a = document.createElement('a');
    a.href = url; a.download = s + '.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  // Editar conversando: el chat con la IA es la forma principal. Los formularios quedan como "modo avanzado".
  let conversacion = null;
  async function abrirConversacion(s, recienCreada = false) {
    conversacion?.cerrar(); editing = false; chatOpen = false;
    conversacion = await crearConversacion({ root, request, subirBinario, descargarZip, slug: s, recienCreada,
      volver: () => { conversacion = null; editing = false; list(); },
      modoAvanzado: (x) => { conversacion = null; load(x); } });
  }
  async function upload(file) {
    if (!slug) throw new Error('Completa la dirección de la landing antes de subir medios.');
    const headers = {'content-type':file.type || 'application/octet-stream'};
    if (!opciones.api) { const { data: { session } } = await sb.auth.getSession(); headers.authorization = `Bearer ${session?.access_token}`; }
    const response = await transport('/api/admin/builder/medio?slug=' + encodeURIComponent(slug) + '&nombre=' + encodeURIComponent(file.name), {method:'POST',headers,body:file});
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo subir el medio');
    medios.push(data); return data;
  }
  async function refreshLanding() {
    const data = await request('/landing?slug=' + encodeURIComponent(slug));
    medios = (await request('/medios?slug=' + encodeURIComponent(slug))).medios;
    ficha = data.ficha || ficha;
    producto = data.producto;
    revision = data.revision;
    espacios = data.espacios || [];
    historial = data.historial || [];
    chat = data.chat || [];
  }
  async function background(path, body) {
    if (busy) return;
    busy = true;
    render();
    try {
      const started = await request(path, 'POST', { slug, ...body });
      let result;
      do {
        await new Promise(resolve => setTimeout(resolve, 1500));
        result = await request('/job/' + started.id);
        const progress = root.querySelector('[data-progress-text]');
        if (progress) progress.textContent = result.progreso;
      } while (result.estado === 'ejecutando');
      if (result.estado !== 'completado') throw new Error(result.progreso);
      await refreshLanding();
      busy = false;
      render();
      notify(result.progreso);
    } catch (error) {
      if (path === '/cambios') await refreshLanding().catch(() => {});
      busy = false;
      render();
      notify(error.message.replace(/Codex/gi, 'IA'), true);
    }
  }
  async function job(section) {
    if (busy) return;
    await saveFicha();
    if (section != null) await request('/producto', 'PUT', { slug, producto });
    busy = true; render();
    try {
      const j = await request('/write', 'POST', { slug, ...(section == null ? {} : { seccion: section }) });
      let result;
      do {
        await new Promise(resolve => setTimeout(resolve, 1500));
        result = await request('/job/' + j.id);
        const progress = root.querySelector('[data-progress-text]');
        if (progress) progress.textContent = result.progreso;
      } while (result.estado === 'ejecutando');
      if (result.estado !== 'completado') throw new Error(result.progreso || 'No se pudieron escribir los textos.');
      const data = await request('/landing?slug=' + encodeURIComponent(slug));
      ficha = data.ficha || ficha; producto = data.producto; revision = data.revision; espacios = data.espacios || []; historial = data.historial || [];
      busy = false; render(); notify('Los textos están listos para revisar.');
    } catch (e) { busy = false; render(); notify(e.message.replace(/Codex/gi, 'IA'), true); }
  }
  document.querySelectorAll('[data-panel-tab]').forEach(tab => tab.addEventListener('click', () => {
    const landings = tab.dataset.panelTab === 'landings';
    const configuracion = tab.dataset.panelTab === 'configuracion';
    document.querySelector('[data-configuracion]').hidden = !configuracion;
    if (configuracion) renderConfig();
    document.querySelectorAll('[data-panel-tab]').forEach(item => item.setAttribute('aria-selected', String(item === tab)));
    root.hidden = !landings;
    document.querySelector('main.grid').hidden = landings || configuracion;
    document.querySelectorAll('.bar .sel, .bar [data-range]').forEach(item => { item.hidden = landings || configuracion; });
  }));
  root.addEventListener('click', e => { if (e.target.closest('[data-open-config]')) document.querySelector('[data-panel-tab=configuracion]').click(); });
  root.addEventListener('focusin', e => { if (e.target.matches('[data-path^="$.legales"]')) { root.querySelector('[data-last-legal]')?.removeAttribute('data-last-legal'); e.target.setAttribute('data-last-legal',''); } });
  root.addEventListener('input', e => {
    const el = e.target;
    if (el.name === 'nombre' && !slugEdited) root.querySelector('[name=slug]').value = slugify(el.value);
    if (el.name === 'slug') slugEdited = true;
    if (['clp', 'clpT', 'bonusCLP'].includes(el.name)) el.value = money(number(el.value));
    if (el.dataset.path && !el.matches('[data-medium-select]')) {
      setPath(el.dataset.path, el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value);
      const counter = el.parentElement.querySelector('[data-count]');
      if (counter) counter.textContent = counter.textContent.replace(/^\d+/, String(el.value.length));
    }
    if (el.dataset.path?.startsWith('$.meta.')) { const preview=root.querySelector('[data-share-preview]'); if(preview) { const title=preview.querySelector('strong'), description=preview.querySelector('p'); if(title) title.textContent=producto.meta.og.title || producto.meta.title || producto.nombre; if(description) description.textContent=producto.meta.og.description || producto.meta.description || ''; } }
    if (el.dataset.color) {
      ficha.colores[el.dataset.color] = el.value;
      root.querySelector(`[data-hex="${el.dataset.color}"]`).value = el.value;
    }
    if (el.dataset.hex && safeColor(el.value)) {
      ficha.colores[el.dataset.hex] = el.value;
      root.querySelector(`[data-color="${el.dataset.hex}"]`).value = el.value;
    }
    updateLive();
  });
  root.addEventListener('change', async e => {
    try {
      if (e.target.dataset.delUpload != null && e.target.files[0]) { const key=e.target.dataset.delUpload, file=e.target.files[0]; capture(); if(file.size>50*1024*1024) throw new Error('El archivo supera los 50 MB. Comprímelo o divídelo en partes.'); notify('Subiendo "'+file.name+'"…'); const headers={'content-type':'application/octet-stream'}; if(!opciones.api){const {data:{session}}=await sb.auth.getSession(); headers.authorization=`Bearer ${session?.access_token}`;} const response=await transport('/api/admin/builder/archivo?slug='+encodeURIComponent(slug)+'&nombre='+encodeURIComponent(file.name),{method:'POST',headers,body:file}); const data=await response.json(); if(!response.ok) throw new Error(data.error); deliveryEntries(key).push(data); render();
        // Se guarda de inmediato: así el archivo no se pierde si se cierra la página sin presionar "Siguiente".
        try { await saveFicha(); notify('Archivo subido y guardado: "'+data.nombre+'".'); } catch (err) { notify('Archivo subido. Falta guardar: '+err.message); }
        return; }
      if (e.target.name === 'bonusType') { capture(); render(); return; }
      if (e.target.dataset.path && e.target.matches('[data-medium-select]')) { setPath(e.target.dataset.path, selectedMedium(e.target.value, getPath(e.target.dataset.path))); render(); return; }
      if (e.target.dataset.active != null) producto.secciones[+e.target.dataset.active].activa = e.target.checked;
      if (e.target.matches('[data-medium-upload]') && e.target.files[0]) {
        const picker = e.target.closest('.medium-picker'), select = picker.querySelector('[data-medium-select]');
        capture(); const uploaded = await upload(e.target.files[0]);
        if (select.dataset.slotSelect != null) { await request('/asignar-imagen','POST',{slug,espacio:espacios[Number(select.dataset.slotSelect)].path,medio:selectedMedium(uploaded.ruta)}); await refreshLanding(); }
        else if (select.dataset.path) setPath(select.dataset.path, selectedMedium(uploaded.ruta));
        else if (select.name === 'bonusImage') { const card = select.closest('[data-bono]'); ficha.bonos[Number(card.dataset.bono)].imagen = selectedMedium(uploaded.ruta); }
        render(); notify('Medio subido.'); return;
      }
      if (e.target.dataset.slotSelect != null && e.target.value) {
        await request('/asignar-imagen','POST',{slug,espacio:espacios[Number(e.target.dataset.slotSelect)].path,medio:selectedMedium(e.target.value)}); await refreshLanding(); render(); notify('Medio asignado y landing reconstruida.'); return;
      }
      if (e.target.matches('[data-medium-controls]')) {
        const picker=e.target.closest('.medium-picker'), select=picker.querySelector('[data-medium-select]'), value=selectedMedium(select.value); if (!value || typeof value !== 'object') return; value.controles=e.target.value === 'true';
        if (select.dataset.slotSelect != null) { await request('/asignar-imagen','POST',{slug,espacio:espacios[Number(select.dataset.slotSelect)].path,medio:value}); await refreshLanding(); }
        else if (select.dataset.path) setPath(select.dataset.path,value);
        else if (select.name === 'bonusImage') ficha.bonos[Number(select.closest('[data-bono]').dataset.bono)].imagen=value;
        render(); return;
      }
      if (e.target.name === 'bonusImage') { capture(); render(); return; }
      updateLive();
    } catch (error) { notify(error.message.replace(/Codex/gi, 'IA'), true); }
  });
  root.addEventListener('dragover', e => { if (e.target.closest('.medium-drop')) e.preventDefault(); });
  root.addEventListener('drop', e => { const zone=e.target.closest('.medium-drop'); if (!zone || !e.dataTransfer.files.length) return; e.preventDefault(); const input=zone.querySelector('input'); input.files=e.dataTransfer.files; input.dispatchEvent(new Event('change',{bubbles:true})); });
  root.addEventListener('click', e => { const tab=e.target.closest('[data-medium-tab]'); if (!tab) return; const picker=tab.closest('.medium-picker'), select=picker.querySelector('select[data-medium-select]'); for (const group of select.querySelectorAll('optgroup')) group.hidden = group.label !== (tab.dataset.mediumTab === 'imagen' ? 'Imágenes' : 'Videos'); picker.querySelectorAll('[data-medium-tab]').forEach(b => b.setAttribute('aria-pressed', String(b===tab))); select.focus(); });
  root.addEventListener('keydown', e => {
    if (e.target.matches('[data-chat-input]') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      root.querySelector('[data-chat-send]')?.click();
    }
  });
  root.addEventListener('focusin', e => { if (e.target.dataset.path?.startsWith('$.correos.')) { root.querySelector('[data-last-email]')?.removeAttribute('data-last-email'); e.target.setAttribute('data-last-email',''); } });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.hasAttribute('data-show-archive')) { verArchivadas=!verArchivadas; return list(); }
      if (b.dataset.copyLanding) { const nombre=prompt('Nombre de la nueva landing'); if(!nombre) return; const nuevoSlug=prompt('Slug de la nueva landing',slugify(nombre)); if(!nuevoSlug) return; await request('/duplicar','POST',{slug:b.dataset.copyLanding,nombre,nuevoSlug}); return list(); }
      if (b.dataset.archive) { if(!confirm('¿Archivar '+b.dataset.archive+'?')) return; await request('/archivar','POST',{slug:b.dataset.archive}); return list(); }
      if (b.dataset.unarchive) { await request('/restaurar-archivo','POST',{id:b.dataset.unarchive}); return list(); }
      if (b.dataset.deleteArchive) { const confirmacion=prompt('Para eliminar definitivamente, escribe el slug: '+b.dataset.archiveSlug); if(confirmacion===null) return; await request('/eliminar-archivo','POST',{id:b.dataset.deleteArchive,confirmacion}); return list(); }
      if (b.dataset.export) { const headers={}; if(!opciones.api){const {data:{session}}=await sb.auth.getSession();headers.authorization='Bearer '+session?.access_token} const response=await transport('/api/admin/builder/exportar?slug='+encodeURIComponent(b.dataset.export),{headers}); if(!response.ok) throw new Error((await response.json()).error || 'No se pudo exportar'); const url=URL.createObjectURL(await response.blob()), a=document.createElement('a'); a.href=url;a.download=b.dataset.export+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return; }
      if (b.dataset.delRemove != null) { capture(); deliveryEntries(b.dataset.delRemove).splice(+b.dataset.index,1); return render(); }
      if (b.dataset.delLink != null) { capture(); const nombre=prompt('Nombre del enlace'); if(!nombre) return; const url=prompt('URL (https:// o http://)'); if(!/^https?:\/\//i.test(url || '')) throw new Error('Ingresa una URL válida.'); deliveryEntries(b.dataset.delLink).push({id:crypto.randomUUID(),nombre,tipo:'enlace',url}); return render(); }
      if (b.dataset.emailVariable) { const target=root.querySelector('[data-last-email]'); if(!target) throw new Error('Selecciona primero un campo del correo.'); target.setRangeText('{{'+b.dataset.emailVariable+'}}',target.selectionStart,target.selectionEnd,'end'); target.dispatchEvent(new Event('input',{bubbles:true})); target.focus(); return; }
      if (b.dataset.emailPreview || b.dataset.emailTest) { const tipo=b.dataset.emailPreview || b.dataset.emailTest; const result=await request('/correo-prueba','POST',{slug,producto,tipo,enviar:!!b.dataset.emailTest}); root.querySelector(`[data-email-frame="${tipo}"]`).srcdoc=result.html; if(b.dataset.emailTest) notify('Correo de prueba guardado en /_correos/.'); return; }
      if (b.dataset.variable) { const target = root.querySelector('[data-last-legal]'); if (!target) throw new Error('Selecciona primero un campo legal.'); const start=target.selectionStart, end=target.selectionEnd, value='{{'+b.dataset.variable+'}}'; target.setRangeText(value,start,end,'end'); target.dispatchEvent(new Event('input',{bubbles:true})); target.focus(); return; }
      if (b.hasAttribute('data-history')) { await refreshLanding(); historialAbierto=!historialAbierto; return render(); }
      if (b.dataset.restore) { if(!confirm('¿Restaurar esta versión? Se guardará una copia del estado actual.')) return; await request('/restaurar','POST',{slug,version:b.dataset.restore}); await refreshLanding(); render(); notify('Versión restaurada.'); return; }
      if (b.hasAttribute('data-list')) { capture(); editing = false; return render(); }
      if (b.hasAttribute('data-new')) {
        // Nueva landing: se crea conversando con la IA. El formulario queda como alternativa ("Prefiero llenar el formulario").
        const limpiar = () => { chat = []; chatOpen = false; existingLanding = false; ficha = {}; producto = null; revision = null; slug = ''; step = 0; visited = 0; slugEdited = false; built = false; };
        limpiar(); editing = false;
        crearAsistente({ root, request, paletas: PALETTES, clavesColor: Object.keys(COLORS),
          subirMedio: async (file, s) => { slug = s; return upload(file); },
          alTerminar: (s) => abrirConversacion(s, true),
          modoAvanzado: () => { limpiar(); editing = true; render(); },
          volver: () => { limpiar(); editing = false; list(); } });
        return;
      }
      if (b.dataset.chatLanding) return abrirConversacion(b.dataset.chatLanding);
      if (b.dataset.edit) return abrirConversacion(b.dataset.edit);
      if (b.dataset.editForm) return await load(b.dataset.editForm);
      if (b.hasAttribute('data-chat-open')) { capture(); chatOpen = true; render(); root.querySelector('[data-chat-input]')?.focus(); return; }
      if (b.hasAttribute('data-chat-close')) { chatOpen = false; return render(); }
      if (b.dataset.chatChip) { root.querySelector('[data-chat-input]').value = b.dataset.chatChip; root.querySelector('[data-chat-input]').focus(); return; }
      if (b.hasAttribute('data-chat-preview')) { step = 4; visited = 4; render(); return; }
      if (b.hasAttribute('data-chat-send')) {
        const instruccion = root.querySelector('[data-chat-input]').value.trim();
        if (!instruccion) return;
        if (!producto) throw new Error('Primero crea los textos de la landing.');
        capture();
        await request('/producto', 'PUT', { slug, producto });
        chat.push({ rol: 'usuario', texto: instruccion });
        return await background('/cambios', { instruccion });
      }
      if (b.hasAttribute('data-ad-generate')) {
        const form = b.closest('[data-ads]');
        const campaign = form.querySelector('[data-ad-campaign]').value.trim();
        if (!campaign) throw new Error('Escribe el nombre de la campaña.');
        let base = form.dataset.base || `/l/${form.dataset.slug}/`;
        if (form.dataset.base && !/^https?:\/\//i.test(base)) base = 'https://' + base;
        const url = new URL(base, location.origin);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('La dirección pública debe ser HTTP o HTTPS.');
        const [source, medium] = form.querySelector('[data-ad-platform]').value.split('|');
        url.searchParams.set('utm_source', source);
        url.searchParams.set('utm_medium', medium);
        url.searchParams.set('utm_campaign', campaign);
        const content = form.querySelector('[data-ad-content]').value.trim();
        if (content) url.searchParams.set('utm_content', content); else url.searchParams.delete('utm_content');
        form.querySelector('[data-ad-result]').value = url.href;
        return;
      }
      if (b.hasAttribute('data-ad-copy')) {
        const value = b.closest('[data-ads]').querySelector('[data-ad-result]').value;
        if (!value) throw new Error('Genera primero el enlace.');
        await navigator.clipboard.writeText(value);
        notify('Enlace copiado.');
        return;
      }
      if (b.dataset.generateImage != null) {
        const index = Number(b.dataset.generateImage);
        const descripcion = root.querySelector(`[data-image-prompt="${index}"]`).value.trim();
        if (!descripcion) throw new Error('Describe la imagen.');
        await saveFicha();
        return await background('/generar-imagen', { espacio: espacios[index].path, descripcion });
      }
      if (b.hasAttribute('data-undo')) {
        const resultado=await request('/deshacer', 'POST', { slug }); if(resultado.confirmar) { if(!confirm('Hay cambios manuales después de este; ¿restaurar igual?')) return; await request('/deshacer','POST',{slug,confirmar:true}); }
        await refreshLanding();
        render();
        notify('Último cambio deshecho.');
        return;
      }
      if (b.hasAttribute('data-next')) { await saveFicha(); step++; visited = Math.max(visited, step); render(); return; }
      if (b.hasAttribute('data-back')) { capture(); step--; render(); return; }
      if (b.dataset.step != null) { capture(); step = +b.dataset.step; render(); return; }
      if (b.hasAttribute('data-add-bono')) { capture(); ficha.bonos.push({ id: 'bono-' + crypto.randomUUID(), nombre: '', descripcion: '', imagen: '', tipo: 'incluido', activo: true, valor: { CLP: 0, USD: 0 }, precio: { CLP: 0, USD: 0 }, entrega: [] }); return render(); }
      if (b.dataset.moveBono) { capture(); const i = +b.dataset.index; const j = i + Number(b.dataset.moveBono); if (j >= 0 && j < ficha.bonos.length) [ficha.bonos[i], ficha.bonos[j]] = [ficha.bonos[j], ficha.bonos[i]]; return render(); }
      if (b.dataset.removeBono != null) { capture(); ficha.bonos.splice(+b.dataset.removeBono, 1); return render(); }
      if (b.dataset.palette) { capture(); Object.keys(COLORS).forEach((key, i) => { ficha.colores[key] = PALETTES[b.dataset.palette][i]; }); return render(); }
      if (b.hasAttribute('data-write')) return await job();
      if (b.dataset.rewrite != null) return await job(+b.dataset.rewrite);
      if (b.hasAttribute('data-save-product')) { const privacyLine='Usamos cookies y píxeles de publicidad para medir y mejorar nuestras campañas.'; if(Object.values(producto.seguimiento || {}).some(x=>x?.activo) && producto.legales?.privacidad) { producto.legales.privacidad.secciones ||= []; if(!producto.legales.privacidad.secciones.some(x=>x.texto===privacyLine)) producto.legales.privacidad.secciones.push({texto:privacyLine}); } const errors=faltantes(); if(errors.length) throw new Error('Completa estos mínimos antes de guardar: '+errors.join('; ')); const d = await request('/producto', 'PUT', { slug, producto }); revision = d.revision; await request('/build', 'POST', { slug }); render(); notify('Textos guardados y landing reconstruida.'); return; }
      if (b.dataset.array) {
        const array = getPath(b.dataset.array), i = +b.dataset.index;
        if (b.dataset.action === 'add') array.push(inicial(specPath(b.dataset.array)?.item));
        if (b.dataset.action === 'remove') array.splice(i, 1);
        if (b.dataset.action === 'up' && i > 0) [array[i - 1], array[i]] = [array[i], array[i - 1]];
        if (b.dataset.action === 'down' && i < array.length - 1) [array[i + 1], array[i]] = [array[i], array[i + 1]];
        return render();
      }
      if (b.dataset.catalog != null) { catalogoEn = catalogoEn === +b.dataset.catalog ? null : +b.dataset.catalog; return render(); }
      if (b.dataset.insertSection) { const spec=esquema[b.dataset.insertSection]; producto.secciones.splice(+b.dataset.after+1,0,{tipo:b.dataset.insertSection,activa:spec.activaInicial,...inicial({tipo:'objeto',campos:spec.campos})}); catalogoEn=null; return render(); }
      if (b.dataset.duplicate != null) { const i=+b.dataset.duplicate; if(!specSeccion(producto.secciones[i].tipo)?.fija) producto.secciones.splice(i+1,0,structuredClone(producto.secciones[i])); return render(); }
      if (b.dataset.deleteSection != null) { if(confirm('¿Eliminar esta sección?')) producto.secciones.splice(+b.dataset.deleteSection,1); return render(); }
      if (b.dataset.move) { const i=+b.dataset.section, j=i+Number(b.dataset.move), a=producto.secciones; if(j>=0 && j<a.length && !specSeccion(a[i].tipo)?.fija && !specSeccion(a[j].tipo)?.fija) [a[i],a[j]]=[a[j],a[i]]; return render(); }
      if (b.hasAttribute('data-build')) { if (producto) { const errors=faltantes(); if(errors.length) throw new Error('Completa estos mínimos antes de guardar: '+errors.join('; ')); const saved = await request('/producto', 'PUT', { slug, producto }); revision = saved.revision; } const result = await request('/build', 'POST', { slug }); built = true; root.querySelector('[data-preview]').src = '/l/' + slug + '/?t=' + Date.now(); notify(result.salida || 'Landing construida.'); return; }
      if (b.hasAttribute('data-register')) { if (!confirm('¿Actualizar este producto, sus precios y bonos en la base de datos?')) return; const result = await request('/registrar', 'POST', { slug }); notify(result.salida || 'Producto registrado.'); return; }
      if (b.dataset.width) { root.querySelector('[data-preview]').style.maxWidth = b.dataset.width === 'mobile' ? '390px' : '100%'; root.querySelectorAll('[data-width]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
    } catch (error) { notify(error.message.replace(/Codex/gi, 'IA'), true); }
  });
  const configRoot = document.querySelector('[data-configuracion]');
  const names = {codex:'Codex en este computador',openai:'OpenAI (API)',anthropic:'Claude – Anthropic (API)',deepseek:'DeepSeek (API)',minimax:'MiniMax (API)',compatible:'Otro compatible con OpenAI'};
  const suggested = {codex:'gpt-6.1-terra',openai:'gpt-4.1',anthropic:'claude-sonnet-4-5',deepseek:'deepseek-chat',minimax:'MiniMax-M1',compatible:''};
  let configData;
  function configFields(use) {
    const value = configData[use]; const choices = use === 'textos' ? Object.keys(names) : ['codex','openai','minimax'];
    return '<fieldset data-use="' + use + '"><legend>' + (use === 'textos' ? 'Textos y cambios' : 'Imágenes') + '</legend><label class="builder-field"><span>Proveedor</span><select data-provider>' + choices.map(id => '<option value="' + id + '" ' + (value.proveedor === id ? 'selected' : '') + '>' + names[id] + '</option>').join('') + '</select></label><label class="builder-field"><span>Modelo</span><input data-model value="' + esc(value.modelo || '') + '"></label>' + (value.proveedor === 'codex' ? '<label class="builder-field"><span>Esfuerzo</span><select data-effort>' + ['low','medium','high'].map(x => '<option ' + (value.esfuerzo === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></label>' : '<label class="builder-field"><span>Clave de API</span><input type="password" data-key autocomplete="new-password" placeholder="' + esc(value.clave && (value.clave.includes('…') || value.clave === '••••') ? value.clave : 'Ingresa la clave') + '"><small>Deja el campo vacío para conservar la clave guardada.</small></label>' + (value.proveedor === 'compatible' ? '<label class="builder-field"><span>URL base</span><input type="url" data-base value="' + esc(value.base || '') + '" placeholder="https://ejemplo.com/v1"></label>' : '')) + '<button type="button" class="b-secondary" data-test="' + use + '">Probar conexión</button></fieldset>';
  }
  async function renderConfig() {
    try { configData = await request('/ia'); drawConfig(); } catch (error) { configRoot.textContent = error.message; }
  }
  function drawConfig() {
    configRoot.innerHTML = '<div class="builder-content"><h1>Configuración</h1><h2>Inteligencia artificial</h2><p class="builder-intro">Codex usa tu cuenta de ChatGPT, pero solo en este computador. Para usar el panel publicado en internet, conecta un proveedor con clave de API.</p><form data-config-form>' + configFields('textos') + configFields('imagenes') + '<button class="b-primary" type="submit">Guardar configuración</button><p data-config-message role="status"></p></form></div>';
  }
  function captureConfig() {
    for (const el of configRoot.querySelectorAll('[data-use]')) { const v = configData[el.dataset.use]; v.modelo = el.querySelector('[data-model]').value.trim(); v.esfuerzo = el.querySelector('[data-effort]')?.value || 'medium'; v.base = el.querySelector('[data-base]')?.value.trim() || ''; v.clave = el.querySelector('[data-key]')?.value || ''; }
    return configData;
  }
  configRoot.addEventListener('change', e => { if (!e.target.matches('[data-provider]')) return; const use = e.target.closest('[data-use]').dataset.use; captureConfig(); configData[use] = {proveedor:e.target.value, modelo: use === 'imagenes' && e.target.value === 'openai' ? 'gpt-image-1' : use === 'imagenes' && e.target.value === 'minimax' ? 'image-01' : suggested[e.target.value], esfuerzo:'medium'}; drawConfig(); });
  configRoot.addEventListener('submit', async e => { e.preventDefault(); const msg = configRoot.querySelector('[data-config-message]'); try { configData = await request('/ia', 'PUT', captureConfig()); codex = configData.textos; const status = root.querySelector('.codex-status'); if (status) status.outerHTML = codexStatus(); drawConfig(); configRoot.querySelector('[data-config-message]').textContent = 'Configuración guardada.'; } catch (error) { msg.textContent = error.message; } });
  configRoot.addEventListener('click', async e => { const button = e.target.closest('[data-test]'); if (!button) return; const msg = configRoot.querySelector('[data-config-message]'); button.disabled = true; msg.textContent = 'Probando conexión…'; try { configData = await request('/ia', 'PUT', captureConfig()); codex = configData.textos; await request('/ia/probar', 'POST', {uso:button.dataset.test}); drawConfig(); configRoot.querySelector('[data-config-message]').textContent = 'Conexión correcta.'; } catch (error) { msg.textContent = error.message; button.disabled = false; } });
  request('/ia').then(value => { codex = value.textos; const el = root.querySelector('.codex-status'); if (el) el.outerHTML = codexStatus(); }).catch(() => { codex = { proveedor: 'no disponible' }; const el = root.querySelector('.codex-status'); if (el) el.outerHTML = codexStatus(); });
  list();
}
