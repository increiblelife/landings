import { readFile } from 'node:fs/promises';

const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|#39|nbsp);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",'#39':"'",nbsp:' '})[e.toLowerCase()] ?? m;
});
const attrs = (tag) => {
  const out = {};
  const start=tag.match(/^<\/?\s*[^\s/>]+/i)?.[0].length||1;
  for (const m of tag.slice(start).matchAll(/([^\s/>=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    const key = m[1].toLowerCase();
    out[key] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
};
const parse = (html, isLegal) => {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const attrHtml = isLegal ? clean.replace(/<a\b[^>]*href=["']\.\.\/["'][^>]*>[\s\S]*?<\/a\s*>/gi, (link) => /\bvolver\b/i.test(link.replace(/<[^>]*>/g,' ')) ? link.replace(/href=(["'])\.\.\/\1/i,'href=$1/$1') : link) : clean;
  const text = decode(clean.replace(/<[^>]*>/g, (tag) => /^(?:<\/?(?:section|article|header|footer|main|nav|div|p|h[1-6]|ul|ol|li|figure|figcaption|form|fieldset|details|summary|dialog|br)\b)/i.test(tag) ? ' ' : '')).replace(/\s+/g, ' ').trim();
  const classes = new Set(), attrsSet = new Set(), sections = [];
  for (const m of attrHtml.matchAll(/<([\w:-]+)\b[^>]*>/g)) {
    const name=m[1].toLowerCase(), a=attrs(m[0]);
    if (a.class) classes.add(a.class.trim());
    for (const [k,v0] of Object.entries(a)) if (k.startsWith('data-') || ['id','href','src','poster'].includes(k)) {
      attrsSet.add(`${k}=${v0}`);
    }
    if(name==='section') sections.push(a['aria-labelledby'] || a.id || '(sin id)');
  }
  return {text,classes:[...classes].sort(),attrs:[...attrsSet].sort(),sections};
};
const diffList = (label, a, b) => {
  const aa=new Set(a),bb=new Set(b), onlyA=[...aa].filter(x=>!bb.has(x)),onlyB=[...bb].filter(x=>!aa.has(x));
  if (!onlyA.length&&!onlyB.length) return [];
  return [`${label}:`,...(onlyA.length?[`  solo original: ${onlyA.join(' | ')}`]:[]),...(onlyB.length?[`  solo generado: ${onlyB.join(' | ')}`]:[])];
};
export function compare(original, generated, {legal=false}={}) {
  const a=parse(original,legal),b=parse(generated,legal),out=[];
  if(a.text!==b.text){let at=0;while(at<a.text.length&&at<b.text.length&&a.text[at]===b.text[at])at++;out.push(`Texto visible: diferencia desde carácter ${at}.` ,`  original: ${a.text.slice(Math.max(0,at-70),at+180)}`,`  generado: ${b.text.slice(Math.max(0,at-70),at+180)}`);}
  out.push(...diffList('Clases',a.classes,b.classes));out.push(...diffList('Atributos data-*, id, href, src y poster',a.attrs,b.attrs));
  if(JSON.stringify(a.sections)!==JSON.stringify(b.sections))out.push(`Orden de secciones:`, `  original: ${a.sections.join(' → ')}`, `  generado: ${b.sections.join(' → ')}`);
  return out;
}
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('comparar-landing.mjs')) {
  const [, , originalPath, generatedPath] = process.argv;
  if(!originalPath||!generatedPath){console.error('Uso: node scripts/comparar-landing.mjs <archivo-original> <archivo-generado>');process.exitCode=2;}
  else {
    const legal=/[/\\]legal[/\\]/i.test(originalPath);
    const [a,b]=await Promise.all([readFile(originalPath,'utf8'),readFile(generatedPath,'utf8')]);
    const diffs=compare(a,b,{legal});
    if(diffs.length){console.log(diffs.join('\n'));process.exitCode=1;}else console.log('0 diferencias');
  }
}
