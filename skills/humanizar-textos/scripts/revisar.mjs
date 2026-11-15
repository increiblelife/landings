#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const ci = args.indexOf('--campos');
let campos;
if (ci >= 0) {
  if (!args[ci + 1]) { console.error('Falta la ruta de --campos.'); process.exit(2); }
  try { campos = readFileSync(args[ci + 1], 'utf8'); } catch (e) { console.error(`No se pudo leer CAMPOS: ${e.message}`); process.exit(2); }
  args.splice(ci, 2);
}
if (args.length !== 1) { console.error('Uso: node revisar.mjs <producto.json|archivo.txt|texto|-> [--campos CAMPOS.md]'); process.exit(2); }
let input;
try { input = args[0] === '-' ? readFileSync(0, 'utf8') : existsSync(args[0]) ? readFileSync(args[0], 'utf8') : args[0]; }
catch (e) { console.error(`No se pudo leer la entrada: ${e.message}`); process.exit(2); }
let data;
try { data = JSON.parse(input.replace(/^\uFEFF/, '')); }
catch (e) {
  if (/\.json$/i.test(args[0]) || /^[\s\uFEFF]*[\[{]/.test(input)) { console.error(`JSON inválido: ${e.message}`); process.exit(2); }
  data = input;
}
const cliches = JSON.parse(readFileSync(fileURLToPath(new URL('../datos/cliches.json', import.meta.url)), 'utf8'));
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = s => s.match(/[\p{L}\p{N}]+(?:[.,][0-9]+)*/gu) || [];
const clean = s => s.replace(/<[^>]*>/g, ' ');
// CAMPOS puede expresar recomendaciones en prosa como «titulo del hero, hasta 32 caracteres».
const limits = { hero: 32, section: 55, card: 45 };
if (campos) {
  const rules = [ ['hero', /`?t[ií]tulo`?\s+del\s+hero\s*,?\s*(?:hasta|m[aá]ximo)\s*(\d+)/i], ['section', /t[ií]tulos\s+de\s+otras\s+secciones\s*,?\s*(?:hasta|m[aá]ximo)\s*(\d+)/i], ['card', /t[ií]tulos\s+de\s+tarjetas\s*,?\s*(?:hasta|m[aá]ximo)\s*(\d+)/i] ];
  for (const [key, re] of rules) { const m = campos.match(re); if (m) limits[key] = Number(m[1]); else delete limits[key]; }
  if (Object.keys(limits).length < 3) console.error('Nota: CAMPOS no expresa todos los límites de título en el formato reconocido; revisa manualmente los restantes.');
}
const findings = [];
function add(path, problem, suggestion, weight = 3) { findings.push({path, problem, suggestion, weight}); }
const excluded = /^(tipo|activa|url|urlEnlace|imagen|video|poster|js|visual|valKey|valorInicial|delay|.*Delay|marcaLogo|_.*)$/i;
function inspect(value, path, key, context) {
  const s = clean(value); const n = norm(s);
  for (const phrase of cliches) {
    const p = norm(phrase);
    if (new RegExp(`(?<![\\p{L}\\p{N}])${esc(p)}(?![\\p{L}\\p{N}])`, 'u').test(n)) add(path, `cliché «${phrase}»`, 'Di el hecho o la acción concreta.');
  }
  for (const term of ['vosotros', 'os', 'vuestro', 'móvil', 'ordenador', 'vale', 'guay', 'coger']) {
    if (new RegExp(`(?<![\\p{L}\\p{N}])${esc(norm(term))}(?![\\p{L}\\p{N}])`, 'u').test(n)) add(path, `peninsularismo «${term}»`, 'Adapta el término al país y revisa el contexto.', 2);
  }
  if (s.includes('—')) add(path, 'raya larga (—)', 'Separa las ideas con punto o puntuación natural.', 2);
  if (/[¡!]/u.test(s)) add(path, 'signo de exclamación', 'Revisa si la frase funciona sin exclamación.', 1);
  if (/\bno (?:es|son) (?:solo|solamente)\b[^.!?]*[,;:]\s*(?:es|son|sino)\b/iu.test(n) || /\bno solo\b[^.!?]*\bsino (?:tambien|que)\b/iu.test(n)) add(path, 'estructura «no es solo X, es Y»', 'Explica directamente qué ofrece.');
  if ((s.match(/\?/g) || []).length >= 3) add(path, 'tres o más preguntas', 'Revisa si son preguntas retóricas encadenadas.', 2);
  const sentences = s.split(/(?<=[.!?])\s+|\n+/u).map(x => x.trim()).filter(Boolean);
  for (const sentence of sentences) {
    const count = words(sentence).length;
    if (count > 25) add(path, `frase de ${count} palabras`, 'Divide la idea donde tenga sentido.', 2);
    const adjectives = norm(sentence).match(/\b(?:rapido|rapida|facil|simple|seguro|segura|eficaz|efectivo|efectiva|increible|unico|unica|innovador|innovadora|poderoso|poderosa|extraordinario|extraordinaria|revolucionario|revolucionaria|perfecto|perfecta|exclusivo|exclusiva|esencial|practico|practica|flexible|intuitivo|intuitiva|completo|completa)(?:s)?\b/g) || [];
    if (adjectives.length >= 3) add(path, `posible exceso de adjetivos (${adjectives.join(', ')})`, 'Conserva el detalle comprobable y elimina calificativos redundantes.', 2);
  }
  for (let i = 2; i < sentences.length; i++) {
    const starts = sentences.slice(i - 2, i + 1).map(x => norm(words(x)[0] || ''));
    if (starts[0] && starts.every(x => x === starts[0])) { add(path, `tres frases seguidas empiezan con «${starts[0]}»`, 'Varía el arranque si el ritmo resulta repetitivo.', 2); break; }
  }
  if (/^titulo$/i.test(key)) {
    const type = context.card ? 'card' : context.sectionType === 'hero' ? 'hero' : context.sectionType ? 'section' : null;
    const max = limits[type]; const length = [...s.replace(/\s+/g, ' ').trim()].length;
    if (max && length > max) add(path, `título ${type === 'hero' ? 'del hero' : type === 'card' ? 'de tarjeta' : 'de sección'}: ${length}/${max} caracteres`, 'Acorta el título y pasa el detalle a la bajada.', 2);
  }
}
function walk(node, path = '$', key = '', context = {}) {
  if (typeof node === 'string') { if (!excluded.test(key)) inspect(node, path, key, context); return; }
  if (Array.isArray(node)) { node.forEach((v, i) => walk(v, `${path}[${i}]`, key, context)); return; }
  if (!node || typeof node !== 'object') return;
  const next = typeof node.tipo === 'string' ? { sectionType: node.tipo, card: false } : context;
  for (const [k, v] of Object.entries(node)) {
    const child = ['items', 'fases', 'rutas', 'errorItems', 'columnas'].includes(k) && next.sectionType ? {...next, card: true} : next;
    walk(v, `${path}.${k}`, k, child);
  }
}
walk(data);
const score = Math.max(0, 100 - findings.reduce((sum, f) => sum + f.weight, 0));
for (const f of findings) console.log(`${f.path} | ${f.problem} | Sugerencia: ${f.suggestion}`);
console.log(`Nota: ${score}/100 · ${findings.length} aviso(s). Heurística orientativa; revisar contexto y veracidad manualmente.`);
process.exitCode = score < 80 ? 1 : 0;
