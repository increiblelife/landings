export const escapeHtml = (value='') => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export function inline(value='') {
  const tokens=[];
  const source=String(value).replace(/<\/?(?:em|strong)>|<br\s*\/?>|<a\s+href=(['"])([^'"]+)\1\s*>(.*?)<\/a>/gis,(match,_q,href,label)=>{
    const token = match.startsWith('<a ')
      ? (/^(https?:|mailto:|tel:|\/|\.\.?\/|#)/i.test(href) ? `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>` : escapeHtml(label))
      : match.toLowerCase();
    tokens.push(token);
    return `\u0000${tokens.length-1}\u0000`;
  });
  let out=escapeHtml(source);
  return out.replace(/\u0000(\d+)\u0000/g,(_m,n)=>tokens[Number(n)]);
}
export function medio(value, alt='') {
  if (!value) return '';
  const m = typeof value === 'string' ? { ruta: value } : value;
  if (!m.ruta) return '';
  const label = m.alt ?? alt;
  if (m.tipo === 'video' || /\.(mp4|webm|mov)$/i.test(m.ruta)) return `<video ${m.controles ? 'controls playsinline' : 'data-autoplay autoplay muted loop playsinline'} preload="metadata"${m.poster ? ` poster="${escapeHtml(m.poster)}"` : ''} aria-label="${escapeHtml(label)}"><source src="${escapeHtml(m.ruta)}" type="${/\.webm$/i.test(m.ruta) ? 'video/webm' : 'video/mp4'}"></video>`;
  return `<img src="${escapeHtml(m.ruta)}" alt="${escapeHtml(label)}" loading="lazy">`;
}
export const img = medio;
export const section = (classes, id, title, body) => `<section class="section ${classes}"${id?` id="${escapeHtml(id)}"`:''}><div class="wrap">${title?`<div class="head"><h2 class="rise">${inline(title)}</h2></div>`:''}${body}</div></section>\n`;
export const cards = (items=[], cls='cards') => `<div class="${cls}">${items.map((x,i)=>`<article class="rise" style="--d:${i*80}ms">${img(x.imagen,x.alt)}${x.titulo?`<h3>${inline(x.titulo)}</h3>`:''}${x.texto?`<p>${inline(x.texto)}</p>`:''}</article>`).join('')}</div>`;
