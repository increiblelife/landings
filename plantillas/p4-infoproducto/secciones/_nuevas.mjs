import { inline, medio, escapeHtml } from './_helpers.mjs';
export { inline, medio };
export const parrafos = t => (Array.isArray(t) ? t : String(t || '').split(/\n+/)).filter(Boolean).map(x => `<p>${inline(x)}</p>`).join('');
export const lista = (a, clase = '') => a?.length ? `<ul class="${clase}">${a.map(x => `<li>${inline(x)}</li>`).join('')}</ul>` : '';
export const boton = d => !d.boton ? '' : d.accion === 'enlace' && /^(https?:|mailto:|tel:|\/|#)/i.test(d.url || '') ? `<a class="btn" href="${escapeHtml(d.url)}">${inline(d.boton)}</a>` : `<button class="btn" type="button" data-buy>${inline(d.boton)}</button>`;
export const encabezado = d => d.titulo || d.bajada ? `<div class="head">${d.titulo ? `<h2 class="rise">${inline(d.titulo)}</h2>` : ''}${d.bajada ? `<p class="intro rise">${inline(d.bajada)}</p>` : ''}</div>` : '';
export const envolver = (d, body, clase = '') => `<section class="section nueva dark ${clase}"><div class="wrap">${encabezado(d)}${body}</div></section>\n`;
export const medioVertical = value => medio(value).replace(/<(video|img)\b/, (tag, tipo) => `${tag} ${tipo === 'video' ? 'onloadedmetadata="if(this.videoHeight>this.videoWidth)this.parentElement.classList.add(\'phone\')"' : 'onload="if(this.naturalHeight>this.naturalWidth)this.parentElement.classList.add(\'phone\')"'}`);
