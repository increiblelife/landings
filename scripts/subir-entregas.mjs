// Sube al depósito privado de Supabase los archivos de landings/<slug>/privado/ que todavía no están allá.
// Sirve para archivos guardados antes de que la entrega pasara a Supabase. No borra nada.
// Uso: npm run entregas:subir
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { uploadDelivery, deliveryExists } from '../api/almacen.mjs';

const ROOT = fileURLToPath(new URL('../landings/', import.meta.url));
let subidos = 0, yaEstaban = 0;
for (const d of await readdir(ROOT, { withFileTypes: true })) {
  if (!d.isDirectory() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.name)) continue;
  const archivos = await readdir(join(ROOT, d.name, 'privado')).catch(() => []);
  for (const f of archivos) {
    const ruta = `privado/${f}`;
    if (!/^privado\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/.test(ruta)) { console.log(`  se omite ${d.name}/${ruta} (nombre no válido)`); continue; }
    if (await deliveryExists(d.name, ruta)) { yaEstaban++; continue; }
    await uploadDelivery(d.name, ruta, await readFile(join(ROOT, d.name, 'privado', f)));
    console.log(`  subido ${d.name}/${f}`); subidos++;
  }
}
console.log(`Listo: ${subidos} archivo(s) subidos, ${yaEstaban} ya estaban en Supabase.`);
