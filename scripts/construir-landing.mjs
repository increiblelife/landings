import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { medio } from '../plantillas/p4-infoproducto/secciones/_helpers.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const slug = process.argv[2];
const fail = (msg) => { console.error(`Error: ${msg}`); process.exit(1); };
const esc = (value='') => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail('indica un slug válido (minúsculas, números y guiones), por ejemplo: metodo-temple');
const out = join(ROOT, 'landings', slug);
const dataPath = process.argv[3] === '--validar' ? join(out, '.producto-candidato.json') : join(out, 'producto.json');
let p;
try { p = JSON.parse((await readFile(dataPath, 'utf8')).replace(/^﻿/, '')); } catch (e) { fail(e.code === 'ENOENT' ? `falta ${dataPath}` : `producto.json no es JSON válido: ${e.message}`); }
for (const field of ['slug','nombre','meta','precios','secciones','pasarelas','vendedor']) if (p[field] == null) fail(`falta el campo obligatorio "${field}" en producto.json`);
if (p.slug !== slug) fail(`el slug de producto.json ("${p.slug}") debe coincidir con "${slug}"`);
if (!p.precios.CLP?.price || !p.precios.USD?.price) fail('precios debe incluir CLP.price y USD.price mayores que cero');
if (!Array.isArray(p.secciones) || !p.secciones.length) fail('secciones debe ser una lista con al menos una sección');
const template = join(ROOT, 'plantillas', p.plantilla || 'p4-infoproducto');
const sectionDir = join(template, 'secciones');
const safePath = (rel, label) => {
  if (typeof rel !== 'string' || rel.startsWith('/') || rel.includes('..') || rel.includes('\\')) fail(`${label} debe ser una ruta relativa dentro de la landing`);
  const abs = resolve(out, rel);
  if (!abs.startsWith(resolve(out) + sep)) fail(`${label} sale de la carpeta de la landing`);
  return abs;
};
const exists = async (rel, label) => {
  const abs = safePath(rel, label);
  try { if (!(await stat(abs)).isFile()) fail(`${label}: no existe ${rel}`); } catch { fail(`${label}: no existe ${rel}`); }
};
const existsMedium = async (value, label) => {
  if (typeof value === 'string') return exists(value, label);
  if (!value || typeof value !== 'object' || Array.isArray(value) || !['imagen','video'].includes(value.tipo) || typeof value.ruta !== 'string' || (value.controles != null && typeof value.controles !== 'boolean') || (value.alt != null && typeof value.alt !== 'string')) fail(`${label}: medio inválido`);
  await exists(value.ruta, `${label}.ruta`);
  if (value.poster) await exists(value.poster, `${label}.poster`);
};
const ids = new Set();
if (p.paginas?.gracias?.imagen) await existsMedium(p.paginas.gracias.imagen, 'paginas.gracias.imagen');
if (!Array.isArray(p.bonos)) fail('bonos debe ser una lista');
for (const [i, b] of p.bonos.entries()) {
  if (!b.id || ids.has(b.id) || !/^[a-z0-9-]+$/.test(b.id)) fail(`bonos[${i}].id debe ser único y válido`);
  ids.add(b.id);
  if (!b.nombre || !['incluido', 'adicional'].includes(b.tipo) || typeof b.activo !== 'boolean') fail(`bonos[${i}]: nombre, tipo y activo son obligatorios`);
  for (const key of ['valor', ...(b.tipo === 'adicional' ? ['precio'] : []), ...(b.precioAnterior ? ['precioAnterior'] : [])]) {
    for (const cur of ['CLP', 'USD']) if (!Number.isSafeInteger(b[key]?.[cur]) || b[key][cur] < 0) fail(`bonos[${i}].${key}.${cur}: monto inválido`);
  }
  if (b.imagen) await existsMedium(b.imagen, `bonos[${i}].imagen`);
}
const aliases = { problema:'pains', 'como-funciona':'pasos', escala:'bloque-propio', fases:'fases-rutas', ilustraciones:'galeria', contenido:'capitulos', bonos:'oferta', 'barra-fija':'barra-fija', announce:'masthead' };
// Toda landing necesita el formulario de compra: sin él, los botones "Comprar" no hacen nada.
// Si la ficha no lo trae (pasa cuando la IA escribe la landing y lo omite), se agrega uno estándar.
if (!p.secciones.some(s => s.tipo === 'checkout' && s.activa !== false)) {
  p.secciones.push({ tipo: 'checkout', activa: true, titulo: p.tipo === 'physical' ? 'Tus datos para el envío' : 'Tus datos para el acceso', boton: 'Ir a pagar', ...(p.tipo === 'physical' ? { hint: 'Aquí te llega la confirmación del pedido.' } : {}) });
}
// Las partes fijas de la página (pie y formulario de compra) se completan con valores estándar cuando
// la ficha no los trae. Así una landing escrita por la IA no falla por un dato de relleno que olvidó.
const ENLACES_LEGALES = [{ texto: 'Términos y condiciones', url: 'legal/terminos.html' }, { texto: 'Privacidad', url: 'legal/privacidad.html' }, { texto: 'Garantía', url: 'legal/garantia.html' }];
const DEFECTOS = {
  footer: { columnas: [{ titulo: 'Información', items: ENLACES_LEGALES }], autor: '' },
  checkout: { terminos: 'Al continuar aceptas los términos y condiciones.', boton: 'Ir a pagar', legalGarantia: 'Garantía de {dias} días según sus' },
  'barra-fija': { boton: 'Comprar' },
};
if (!p.secciones.some(s => s.tipo === 'footer' && s.activa !== false)) p.secciones.push({ tipo: 'footer', activa: true });
for (const s of p.secciones) {
  for (const [k, v] of Object.entries(DEFECTOS[s.tipo] || {})) {
    if (s[k] == null || (Array.isArray(v) ? !Array.isArray(s[k]) || !s[k].length : typeof v === 'string' && v && s[k] === '')) s[k] = structuredClone(v);
  }
}
const esquema = JSON.parse(await readFile(join(template, 'esquema.json'), 'utf8'));
const { validarSecciones } = await import(pathToFileURL(join(template, 'validar-esquema.mjs')));
const errores = await validarSecciones(p.secciones, esquema, aliases, existsMedium);
if (errores.length) fail(errores.join('; '));
const readTemplate = (name) => readFile(join(template, name), 'utf8').catch(() => fail(`falta el archivo de plantilla ${name}`));
const renderers = new Map();
const rendered = [];
for (const s of p.secciones) {
  if (s.activa === false) continue;
  const tipo = aliases[s.tipo] || s.tipo;
  let renderer = renderers.get(tipo);
  if (!renderer) {
    try { renderer = (await import(pathToFileURL(join(sectionDir, `${tipo}.mjs`)))).default; }
    catch { fail(`falta el parcial plantillas/${p.plantilla || 'p4-infoproducto'}/secciones/${tipo}.mjs`); }
    renderers.set(tipo,renderer);
  }
  let fragment=await renderer(s,p);
  const fondo=['oscuro','claro','acento'].includes(s.diseno?.fondo) ? 'variante-'+s.diseno.fondo : '';
  const posicion=['izquierda','derecha','arriba'].includes(s.diseno?.posicionMedio) ? 'medio-'+s.diseno.posicionMedio : '';
  if (fondo || posicion) fragment=fragment.replace('class="', 'class="'+[fondo,posicion].filter(Boolean).join(' ')+' ');
  rendered.push(['masthead','footer','barra-fija','checkout'].includes(tipo) ? [tipo,fragment] : ['contenido',fragment]);
}
let html = await readTemplate('index.shell.html');
for (const [slot,type] of [['MASTHEAD','masthead'],['FOOTER','footer'],['BARRA_FIJA','barra-fija'],['CHECKOUT','checkout']]) {
  html=html.replace(`{{${slot}}}`,rendered.find(([t])=>t===type)?.[1]||'');
}
html = html.replace('{{SECCIONES}}', rendered.filter(([t])=>t==='contenido').map(([,fragment])=>fragment).join(''))
  .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.meta.title || p.nombre)}</title>`)
  .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.meta.description || '')}">`)
  .replace(/<meta name="theme-color" content="[^"]*">/, `<meta name="theme-color" content="${esc(p.colores?.primary || '#0F2C32')}">`);
html = html.replaceAll('Método Temple', esc(p.nombreLegal || p.nombre)).replaceAll('MÃ©todo Temple', esc(p.nombreLegal || p.nombre)).replaceAll('Temple', esc(p.marca || p.nombre));
if (p.marcaLogo) html = html.replaceAll('TEMPLE', esc(p.marcaLogo));
const rutaMedio = v => typeof v === 'string' ? v : v?.tipo === 'video' ? v.poster : v?.ruta;
const hero = p.secciones.find(s => s.tipo === 'hero');
const compartir = rutaMedio(p.meta.og?.imagen) || rutaMedio(hero?.imagen) || hero?.poster || (typeof hero?.video === 'object' ? hero.video.poster : '');
if (compartir) await exists(compartir, 'meta.og.imagen');
const base = String(p.url || p.dominio || '').trim();
const absoluta = ruta => { if (!base) return ruta; try { return new URL(ruta, (/^https?:\/\//i.test(base) ? base : 'https://' + base).replace(/\/?$/, '/')).href; } catch { return ruta; } };
const tituloRedes = p.meta.og?.title || p.meta.title || p.nombre, descripcionRedes = p.meta.og?.description || p.meta.description || '';
const etiquetas = [['property','og:type','website'],['property','og:title',tituloRedes],['property','og:description',descripcionRedes],...(compartir ? [['property','og:image',absoluta(compartir)]] : []),['name','twitter:card','summary_large_image'],['name','twitter:title',tituloRedes],['name','twitter:description',descripcionRedes],...(compartir ? [['name','twitter:image',absoluta(compartir)]] : [])];
html=html.replace('</head>',etiquetas.map(([a,k,v])=>'<meta '+a+'="'+k+'" content="'+esc(v)+'">').join('\n')+'\n<link rel="icon" href="favicon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="favicon.svg">\n</head>');
const seguimiento = {
 meta: p.seguimiento?.meta?.activo && /^\d+$/.test(p.seguimiento.meta.pixelId || '') ? p.seguimiento.meta.pixelId : null,
 google: p.seguimiento?.google?.activo && /^(?:G|AW)-[A-Za-z0-9]+$/.test(p.seguimiento.google.id || '') ? {id:p.seguimiento.google.id,label:/^[A-Za-z0-9_-]+$/.test(p.seguimiento.google.conversionLabel || '') ? p.seguimiento.google.conversionLabel : ''} : null,
 tiktok: p.seguimiento?.tiktok?.activo && /^[A-Za-z0-9]+$/.test(p.seguimiento.tiktok.pixelId || '') ? p.seguimiento.tiktok.pixelId : null
};
const pixelScript = (await readTemplate('pixeles.js')).replace('{{SEGUIMIENTO}}',JSON.stringify(seguimiento).replaceAll('<','\\u003c'));
const apiBase = String(p.api?.base || '').trim().replace(/\/+$/, '');
if (apiBase && !/^https?:\/\/[^\s/]+(?:\/[^\s]*)?$/.test(apiBase)) fail('api.base debe ser una URL HTTP o HTTPS');
html=html.replace('</head>','<script>'+pixelScript+'</script>\n</head>');
let app = await readTemplate('app.js');
app=app.replace('{{API_BASE}}',JSON.stringify(apiBase));
const runtimePrices = Object.fromEntries(Object.entries(p.precios).map(([currency, price]) => [currency, { price:price.price, compare:price.compare_at, bonuses:(p.bonos||[]).filter((b)=>b.activo && b.tipo === 'incluido').map((b)=>b.valor?.[currency]||0) }]));
app = app.replaceAll('{{SLUG}}', JSON.stringify(slug)).replace('{{PRECIOS}}', JSON.stringify(runtimePrices)).replace('{{TEXTOS}}', JSON.stringify({...{"ahorras":"Ahorras","bonoSingular":"+ Bono incluido:","bonoPlural":"+ Bonos incluidos:","valor":"valor","pagoCLP":"Pago seguro con Mercado Pago o transferencia","pagoUSD":"Pago seguro con tarjeta internacional o transferencia","monedaCLP":"¿Estás fuera de Chile? Ver precio en dólares","monedaUSD":"¿Estás en Chile? Ver precio en pesos","gratis":"Gratis","agregalo":"Agrégalo por","incluido":"Incluido","total":"Total","pais":"País","nombre":"Nombre y apellido","correo":"Correo","telefono":"Teléfono","rut":"RUT","opcional":"(opcional)","cerrar":"Cerrar","conectorLegal":"y la","garantiaLegal":"Garantía de {dias} días según sus","errorNombre":"Escribe tu nombre.","errorCorreo":"Revisa tu correo: ahí te llega el acceso.","errorPago":"Elige un medio de pago.","cargando":"Preparando tu pago…","errorCarga":"No pudimos cargar los medios de pago. Revisa tu conexión.","errorOrden":"No pudimos crear tu orden","agregar":"Agregar","por":"por"}, ...p.textos, soloChile: !(p.pasarelas?.internacional?.length), botonPago:p.secciones.find(s=>s.tipo==='checkout')?.boton||'Ir a pagar'})).replaceAll('{{BLOQUE_JS}}', JSON.stringify(p.bloquePropio?.js ? './' + p.bloquePropio.js.replaceAll('\\','/').replace(/^\.\//, '') : ''));
if (Array.isArray(p.fuentes) && p.fuentes.length) {
  const families=p.fuentes.map((f)=>f.replaceAll(' ','+')).join('&family=');
  html=html.replace(/https:\/\/fonts\.googleapis\.com\/css2\?family=[^&"]+(?:&family=[^&"]+)*&display=swap/,`https://fonts.googleapis.com/css2?family=${families}&display=swap`);
}
let css=await readTemplate('styles.css');
const colorTokens={primary:'--bg',accent:'--cobre',...p.tokens};
function tematizar(texto) {
 const rgb = h => {h=h.slice(1); if(h.length===3) h=[...h].map(c=>c+c).join(''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
 const bases=[[rgb('#0F2C32'),rgb(p.colores?.primary || '#0F2C32')],[rgb('#D4874A'),rgb(p.colores?.accent || '#D4874A')]]; const vars=new Map();
 const color=h=>{const old=rgb(h); if(old.every(v=>v===255)||old.every(v=>v===0)) return h; const dist=x=>old.reduce((n,v,i)=>n+(v-x[0][i])**2,0); const [ref,actual]=dist(bases[0])<=dist(bases[1])?bases[0]:bases[1]; const key='--tono-'+old.map(v=>v.toString(16).padStart(2,'0')).join(''); vars.set(key,'#'+old.map((v,i)=>Math.max(0,Math.min(255,v+actual[i]-ref[i])).toString(16).padStart(2,'0')).join('')); return 'var('+key+')';};
 texto=texto.replace(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([.\d]+)\s*\)/gi,(all,r,g,b,a)=>{if(+r===0&&+g===0&&+b===0)return all; return 'color-mix(in srgb, '+color('#'+[r,g,b].map(v=>(+v).toString(16).padStart(2,'0')).join(''))+' '+Number(a)*100+'%, transparent)';});
 texto=texto.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi,color); return ':root{'+[...vars].map(([k,v])=>k+':'+v).join(';')+'}\n'+texto;
}
css=tematizar(css);
for(const [key,value] of Object.entries(p.colores||{})){const token=({bg2:'--salvia',secondary:'--bg2',text:'--text',muted:'--muted',...colorTokens})[key]||`--${key}`;css=css.replace(new RegExp(`(${token}\\s*:\\s*)[^;]+`),`$1${value}`);}
if (process.argv[3] === '--validar') { console.log('Producto válido'); process.exit(0); }
const favicon=rutaMedio(p.meta.favicon);
if(favicon){ await exists(favicon,'meta.favicon'); for(const size of [32,180]) { const result=spawnSync('ffmpeg',['-y','-i',safePath(favicon,'meta.favicon'),'-vf','scale='+size+':'+size+':force_original_aspect_ratio=decrease,pad='+size+':'+size+':(ow-iw)/2:(oh-ih)/2:color=0x00000000','-frames:v','1',join(out,'favicon-'+size+'.png')],{encoding:'utf8'}); if(result.status!==0) fail('No se pudo generar el favicon con ffmpeg: '+(result.error?.message || result.stderr)); } html=html.replace('href="favicon.svg" type="image/svg+xml"','href="favicon-32.png" type="image/png"').replace('rel="apple-touch-icon" href="favicon.svg"','rel="apple-touch-icon" href="favicon-180.png"'); }
else {const inicial=esc((p.marca||p.nombre||'?').trim().charAt(0).toUpperCase()); await writeFile(join(out,'favicon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="'+esc(p.colores?.accent||'#D4874A')+'"/><text x="90" y="125" text-anchor="middle" font-family="sans-serif" font-size="110" fill="'+esc(p.colores?.primary||'#0F2C32')+'">'+inicial+'</text></svg>');}
await writeFile(join(out,'index.html'),html); await writeFile(join(out,'app.js'),app); await writeFile(join(out,'styles.css'),css);
const paginasDefecto=JSON.parse(await readTemplate('paginas-defecto.json'));
for(const f of ['pago-demo.html','gracias.html','acceso.html']){let content=await readTemplate(f); const key=f==='pago-demo.html'?'pagoDemo':f.replace('.html',''); const cfg={...paginasDefecto[key],...p.paginas?.[key]}; content=content.replace(/<style>([\s\S]*?)<\/style>/g, (_, styles) => '<style>' + tematizar(styles) + '</style>'); content=content.replaceAll('{{API_BASE}}',JSON.stringify(apiBase)); if(f==='gracias.html') content=content.replace('</head>','<script>'+pixelScript+'</script>\n</head>'); content=content.replace('{{PAGINA_JSON}}', JSON.stringify(cfg).replaceAll('<','\\u003c')); for(const [k,v] of Object.entries(cfg)) if(typeof v==='string') content=content.replaceAll('{{PAGINA_'+k+'}}',esc(v));content=content.replaceAll('Método Temple',p.nombreLegal||p.nombre).replaceAll('Temple',p.marca||p.nombre).replaceAll('TEMPLE',p.marcaLogo||(p.marca||p.nombre).toUpperCase()).replaceAll('hola@metodotemple.com',p.vendedor.correo||'hola@tudominio.com'); if (f === 'gracias.html') content=content.replace('{{MEDIO_GRACIAS}}', medio(p.paginas?.gracias?.imagen)); await writeFile(join(out,f),content);}
await mkdir(join(out,'legal'),{recursive:true});
const legales = {...JSON.parse(await readTemplate('legales-defecto.json')), ...p.legales};
const legalVars = {'vendedor.nombre':[p.vendedor.nombre,'[nombre completo o razón social]'], 'vendedor.rut':[p.vendedor.rut,'[RUT]'], 'vendedor.domicilio':[p.vendedor.domicilio,'[dirección, comuna, región]'], 'vendedor.correo':[p.vendedor.correo,'[hola@tudominio.com]'], 'producto.nombre':[p.nombreLegal || p.nombre,'[producto]'], 'garantia.dias':[p.garantia?.dias,'[días]'], fecha:[p.vendedor.fecha,'[fecha de publicación]']};
const legalText = text => String(text || '').replace(/\{\{([\w.]+)\}\}/g, (match,key) => { const pair=legalVars[key]; if(!pair) return match; const value=String(pair[0] ?? '').trim(); return !value || /^\[.*\]$/.test(value) ? '<mark>'+esc(value || pair[1])+'</mark>' : esc(value); });
if (Object.values(p.seguimiento || {}).some(x=>x?.activo)) { const privacidad=structuredClone(legales.privacidad); privacidad.secciones ||= []; const texto='Usamos cookies y píxeles de publicidad para medir y mejorar nuestras campañas.'; if(!privacidad.secciones.some(x=>x.texto===texto)) privacidad.secciones.push({texto}); legales.privacidad=privacidad; }
const renderLegal = page => '<h1>'+legalText(page.titulo)+'</h1>\n<p class="date">Última actualización: '+legalText(page.actualizado)+'</p>\n'+(page.secciones||[]).map(x => (x.titulo ? '<h2>'+legalText(x.titulo)+'</h2>\n' : '')+legalText(x.texto)).join('\n');
for(const f of ['terminos.html','privacidad.html','garantia.html','legal.css']){let content=await readTemplate(`legal/${f}`); if (f === 'legal.css') content = tematizar(content); if (f.endsWith('.html')) content=content.replace('{{CONTENIDO_LEGAL}}',renderLegal(legales[f.replace('.html','')]));const values={'[nombre completo o razón social]':p.vendedor.nombre,'[RUT]':p.vendedor.rut,'[dirección, comuna, región]':p.vendedor.domicilio,'[hola@tudominio.com]':p.vendedor.correo,'[privacidad@tudominio.com]':p.vendedor.privacidad,'[fecha de publicación]':p.vendedor.fecha,'[año]':p.vendedor.anio};for(const[from,to]of Object.entries(values)) if (to) content=content.replaceAll(from,esc(to)); if(f==='garantia.html') { content=content.replaceAll('30 días', `${esc(p.garantia?.dias ?? 30)} días`); if(p.vendedor.garantia) content=content.replaceAll(esc(p.vendedor.correo||'[hola@tudominio.com]'),esc(p.vendedor.garantia)); }content=content.replaceAll('Método Temple',esc(p.nombreLegal||p.nombre)).replaceAll('Temple',esc(p.marca||p.nombre)).replaceAll('La mano dominante',esc(p.secciones.find(s=>s.tipo==='footer')?.autor||'' )).replace('href="/"','href="../"');await writeFile(join(out,'legal',f),content);}
console.log(`Landing "${slug}" construida en landings/${slug}/`);
