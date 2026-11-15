import {inline,escapeHtml} from './_helpers.mjs';
const list=(xs,cls)=>`<ul class="${cls}">${xs.map(x=>`<li>${inline(x.texto||x.titulo||'')}</li>`).join('')}</ul>`;
export default d=>`<section class="section dark" aria-labelledby="quien-t"><div class="wrap fit"><div class="rise"><h2 id="quien-t">${inline(d.titulo)}</h2>${list(d.si,'yes')}</div><div class="rise" style="--d:${escapeHtml(d.noDelay||'100ms')}"><h2>${inline(d.tituloNo||'No es para ti si…')}</h2>${list(d.no,'no')}</div></div></section>\n`;
