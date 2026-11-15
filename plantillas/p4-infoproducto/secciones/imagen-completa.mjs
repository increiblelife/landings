import { inline, medio } from './_nuevas.mjs';
export default d => `<section class="nueva nueva--completa"><figure>${medio(d.medio)}${d.leyenda ? `<figcaption>${inline(d.leyenda)}</figcaption>` : ''}</figure></section>\n`;
