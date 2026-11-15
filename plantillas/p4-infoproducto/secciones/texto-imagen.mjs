import { medio, parrafos, lista, boton, envolver } from './_nuevas.mjs';
export default d => envolver(d, `<div class="nueva__grid"><div class="nueva__copy">${parrafos(d.texto)}${lista(d.vinetas, 'nueva__checks')}${boton(d)}</div><div class="nueva__media">${medio(d.medio)}</div></div>`, 'nueva--texto-imagen');
