import { inline, lista, envolver } from './_nuevas.mjs';
export default d => envolver(d, `<div class="nueva__comparacion">${[d.columnaA,d.columnaB].map((c,i) => `<article class="nueva__tarjeta nueva__comparacion-${i ? 'b' : 'a'}"><h3>${inline(c?.titulo)}</h3>${lista(c?.items)}</article>`).join('')}</div>`, 'nueva--comparacion');
