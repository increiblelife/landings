// Publica una landing: deja SOLO sus archivos públicos en una rama propia de GitHub (web-<slug>).
// Hostinger despliega esa rama en el subdominio de la landing y la vuelve a desplegar con cada publicación.
// Nunca incluye producto.json, fichas, historial, entregables ni el pago de demostración.
// Uso: npm run publicar -- <slug>        (antes: npm run construir -- <slug>)
import { readFile, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isSafePath } from '../server/rutas.mjs';

const slug = process.argv[2];
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '')) { console.error('Indica la landing: npm run publicar -- <slug>'); process.exit(1); }
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dir = join(ROOT, 'landings', slug);
const rama = `web-${slug}`;
const git = (args, opts = {}) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts }).trim();

// ---- qué se publica
const FIJOS = ['index.html', 'styles.css', 'app.js', 'gracias.html', 'acceso.html', 'favicon.svg', 'favicon-32.png', 'favicon-180.png'];
const archivos = new Map(); // ruta pública → contenido
const existe = async (p) => !!(await stat(p).catch(() => null))?.isFile();
for (const f of FIJOS) if (await existe(join(dir, f))) archivos.set(f, await readFile(join(dir, f)));
if (!archivos.has('index.html')) { console.error(`La landing "${slug}" no está construida. Corre: npm run construir -- ${slug}`); process.exit(1); }
async function carpeta(rel) {
  for (const d of await readdir(join(dir, rel), { withFileTypes: true }).catch(() => [])) {
    const r = `${rel}/${d.name}`;
    if (d.isDirectory()) await carpeta(r); else if (d.isFile()) archivos.set(r, await readFile(join(dir, r)));
  }
}
await carpeta('legal'); await carpeta('bloques');
// De img/ solo lo que la página usa de verdad (la carpeta guarda también originales y pruebas).
const texto = [...archivos].filter(([r]) => /\.(html|css|js)$/.test(r)).map(([, c]) => c.toString('utf8')).join('\n');
const usados = new Set([...texto.matchAll(/img\/[A-Za-z0-9_.\/() +@-]+?\.(?:jpe?g|png|webp|svg|gif|mp4|webm|mov|woff2|ico)/gi)].map((m) => m[0]));
for (const r of usados) if (await existe(join(dir, r))) archivos.set(r, await readFile(join(dir, r)));

// ---- comprobaciones de seguridad antes de publicar
const prohibido = [...archivos.keys()].filter((r) => !isSafePath('/' + r) || /(^|\/)(producto|ficha|chat|revision)\.json$|pago-demo|(^|\/)(privado|historial)\//i.test(r));
if (prohibido.length) { console.error('No publico: hay archivos internos en la lista:\n' + prohibido.join('\n')); process.exit(1); }
const secretos = [...archivos].filter(([r, c]) => /\.(html|css|js|json|txt)$/.test(r) && /sb_secret_|APP_USR-\d|SUPABASE_SECRET|re_[A-Za-z0-9]{8,}_/.test(c.toString('utf8'))).map(([r]) => r);
if (secretos.length) { console.error('No publico: parece haber una clave dentro de:\n' + secretos.join('\n')); process.exit(1); }

// Marca de versión: el panel la compara para saber si lo publicado está al día.
const huella = createHash('sha256'); for (const [r, c] of [...archivos].sort(([a], [b]) => a.localeCompare(b))) huella.update(r).update(c);
const version = huella.digest('hex').slice(0, 16);
archivos.set('version.txt', Buffer.from(version + '\n'));

// ---- commit en la rama web-<slug>, sin tocar la carpeta de trabajo ni la rama actual
const indice = join(tmpdir(), `publicar-${randomUUID()}.idx`);
const env = { ...process.env, GIT_INDEX_FILE: indice };
for (const [r, c] of archivos) {
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: ROOT, input: c, encoding: 'utf8' }).trim();
  git(['update-index', '--add', '--cacheinfo', `100644,${blob},${r}`], { env });
}
const arbol = git(['write-tree'], { env });
try { git(['fetch', '-q', 'origin', `${rama}:refs/remotes/origin/${rama}`], { stdio: 'pipe' }); } catch {}
let padre = ''; try { padre = git(['rev-parse', '-q', '--verify', `refs/remotes/origin/${rama}`], { stdio: 'pipe' }); } catch {}
if (padre && git(['rev-parse', `${padre}^{tree}`]) === arbol) { console.log(`Sin cambios: lo publicado ya está al día (versión ${version}).`); process.exit(0); }
const commit = git(['commit-tree', arbol, ...(padre ? ['-p', padre] : []), '-m', `Publicar ${slug} (${version})`]);
git(['update-ref', `refs/heads/${rama}`, commit]);
// En este computador "git push" a veces termina con código de error aunque haya subido bien,
// así que el resultado se comprueba preguntándole a GitHub qué quedó en la rama.
try { git(['push', 'origin', `${commit}:refs/heads/${rama}`], { stdio: 'pipe' }); } catch {}
const remoto = git(['ls-remote', 'origin', `refs/heads/${rama}`]).split(/\s/)[0];
if (remoto !== commit) { console.error('No se pudo subir a GitHub. Revisa tu conexión e inténtalo de nuevo.'); process.exit(1); }
const peso = [...archivos.values()].reduce((n, c) => n + c.length, 0);
console.log(`Publicado en la rama ${rama}: ${archivos.size} archivos, ${(peso / 1048576).toFixed(1)} MB, versión ${version}.`);
