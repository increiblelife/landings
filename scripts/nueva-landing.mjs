import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const slug = process.argv[2];
const arg = process.argv.indexOf('--plantilla');
const templateName = arg >= 0 ? process.argv[arg + 1] : 'p4-infoproducto';
const plantilla = join(root,'plantillas',templateName);
const fail = (m) => { console.error(`Error: ${m}`); process.exit(1); };
if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail('indica un slug válido (minúsculas, números y guiones), por ejemplo: mi-producto');
if (templateName !== 'p4-infoproducto') fail(`no existe la plantilla "${templateName}"`);
const folder = join(root,'landings',slug);
try { await mkdir(folder); } catch (e) { fail(e.code === 'EEXIST' ? `ya existe landings/${slug}` : e.message); }
await mkdir(join(folder,'img'));
const sample = JSON.parse(await readFile(join(plantilla,'ejemplo.json'),'utf8'));
sample.slug = slug;
sample.nombre = 'Nombre del producto';
sample.nombreLegal = 'Nombre del producto';
sample.marca = 'Nombre del producto';
sample.marcaLogo = 'NOMBRE';
sample.meta.title = 'Nombre del producto';
sample.meta.description = 'Descripción breve del producto.';
sample.imagenes = [];
sample.videos = [];
delete sample.bloquePropio;
sample._ayuda = 'Completa los campos semánticos descritos en plantillas/p4-infoproducto/CAMPOS.md. Las imágenes van dentro de img/. Precios en CLP y USD; compare_at es el precio tachado.';
await writeFile(join(folder,'producto.json'),JSON.stringify(sample,null,2)+'\n');
console.log(`Landing de ejemplo creada en landings/${slug}/`);
