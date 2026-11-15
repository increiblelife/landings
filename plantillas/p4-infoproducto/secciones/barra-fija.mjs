import {inline} from './_helpers.mjs';
export default (d,p)=>`<div class="sticky" data-sticky aria-hidden="true"><span class="name">${inline(d.titulo||p.nombre)} <b data-price>$${Number(p.precios.CLP.price).toLocaleString('es-CL')}</b></span> <button class="btn btn--sm" type="button" data-buy tabindex="-1">${inline(d.boton)}</button></div>\n`;
