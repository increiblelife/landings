import { inline, envolver } from './_nuevas.mjs';
export default d => envolver(d, `<div class="nueva__tabla"><table><thead><tr>${(d.encabezados||[]).map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${(d.filas||[]).map(f => `<tr>${(f.celdas||[]).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
