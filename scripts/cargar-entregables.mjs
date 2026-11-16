// Sube archivos como "producto final" de una landing, sin pasar por el panel.
// Los copia al depósito privado de Supabase y los deja anotados en producto.json (y ficha.json si existe).
// Reemplaza lo que hubiera en cada destino. Después hay que reconstruir la landing.
//
// Uso: node --env-file=.env.local scripts/cargar-entregables.mjs <slug> <destino>=<archivo>[::Nombre visible] ...
//   destino = principal  o  el id de un bono (por ejemplo: pareja)
// Ejemplo: ... metodo-temple "principal=C:\ruta\guia.zip::Método Temple (guía)" "pareja=C:\ruta\pareja.pdf"
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { uploadDelivery } from '../api/almacen.mjs';

const [slug, ...pares] = process.argv.slice(2);
if (!slug || !pares.length) { console.error('Faltan datos. Mira el uso al inicio de este archivo.'); process.exit(1); }
const dir = fileURLToPath(new URL(`../landings/${slug}/`, import.meta.url));
const leer = async (f) => JSON.parse((await readFile(join(dir, f), 'utf8')).replace(/^\uFEFF/, ''));
const p = await leer('producto.json');
p.entrega ||= { principal: [] };
const nuevos = {};
for (const par of pares) {
  const [destino, resto] = par.split(/=(.*)/s);
  const [archivo, visible] = resto.split('::');
  const ext = extname(archivo).slice(1).toLowerCase();
  if (!/^[a-z0-9]{1,10}$/.test(ext)) { console.error(`Extensión no válida: ${archivo}`); process.exit(1); }
  if (destino !== 'principal' && !p.bonos?.some((b) => b.id === destino)) { console.error(`No existe el bono "${destino}". Bonos: ${(p.bonos || []).map((b) => b.id).join(', ')}`); process.exit(1); }
  const id = randomUUID(), ruta = `privado/${id}.${ext}`;
  await uploadDelivery(slug, ruta, await readFile(archivo));
  await mkdir(join(dir, 'privado'), { recursive: true });
  await copyFile(archivo, join(dir, ruta)); // copia local de respaldo (no se sube a git)
  (nuevos[destino] ||= []).push({ id, nombre: visible || basename(archivo), tipo: 'archivo', ruta });
  console.log(`  subido a ${destino}: ${visible || basename(archivo)}`);
}
for (const [destino, lista] of Object.entries(nuevos)) {
  if (destino === 'principal') p.entrega.principal = lista;
  else p.bonos.find((b) => b.id === destino).entrega = lista;
}
await writeFile(join(dir, 'producto.json'), JSON.stringify(p, null, 2) + '\n');
// La ficha, si existe, debe decir lo mismo: el panel guarda la entrega desde ahí.
try { const f = await leer('ficha.json'); f.entrega = p.entrega; if (f.bonos) for (const b of f.bonos) { const o = p.bonos.find((x) => x.id === b.id); if (o) b.entrega = o.entrega || []; } await writeFile(join(dir, 'ficha.json'), JSON.stringify(f, null, 2) + '\n'); } catch {}
console.log('Listo. Ahora reconstruye la landing: npm run construir -- ' + slug);
