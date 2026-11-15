import {inline} from './_helpers.mjs';
export default d=>`<section class="section dark" id="preguntas" aria-labelledby="faq-t"><div class="wrap faq"><h2 id="faq-t">${inline(d.titulo)}</h2><div class="faq__list">${d.preguntas.map(q=>`<details name="faq"><summary>${inline(q.pregunta)}</summary><p>${inline(q.respuesta)}</p></details>`).join('')}</div></div></section>\n`;
