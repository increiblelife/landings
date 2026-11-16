// Prueba de punta a punta de la entrega digital desde Supabase Storage (depósito privado "entregas").
// Crea una landing y un producto DE PRUEBA, sube un archivo, compra, descarga, reembolsa y comprueba que se corta.
// Usa la base de PRUEBAS. Al terminar borra la landing y el archivo, y deja el producto archivado.
// Uso: npm run test:entrega
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { uploadDelivery, signedDeliveryUrl, storagePath, deliveryExists } from '../../api/almacen.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = 4900 + Math.floor(Math.random() * 90), API = `http://127.0.0.1:${PORT}`;
const SLUG = 'zz-prueba-entrega', ID = 'guia-prueba', RUTA = 'privado/archivo-de-prueba.txt', CONTENIDO = `contenido secreto ${Date.now()}`;
const DIR = join(ROOT, 'landings', SLUG);
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const paso = (t) => console.log('  ✓ ' + t);
let server, fallo = null, salida = '';

try {
  // Landing mínima: solo lo que la API lee para saber qué entregar.
  await mkdir(DIR, { recursive: true });
  await writeFile(join(DIR, 'producto.json'), JSON.stringify({ slug: SLUG, entrega: { principal: [{ id: ID, nombre: 'Guía de prueba', tipo: 'archivo', ruta: RUTA }] } }));
  const { error: ep } = await db.from('products').upsert({ slug: SLUG, name: 'Producto de prueba de entrega', type: 'digital', status: 'active', price: 1000, prices: { CLP: { price: 1000 } }, gateways_cl: ['transfer', 'mercadopago'], is_test: true }, { onConflict: 'slug' });
  assert.equal(ep, null, ep?.message);

  console.log('A. Depósito privado');
  await uploadDelivery(SLUG, RUTA, Buffer.from(CONTENIDO), 'text/plain');
  assert.equal(await deliveryExists(SLUG, RUTA), true); paso('el archivo se sube al depósito');
  const publica = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/public/entregas/${storagePath(SLUG, RUTA)}`);
  const directa = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/entregas/${storagePath(SLUG, RUTA)}`, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY } });
  assert.notEqual(publica.status, 200); assert.notEqual(directa.status, 200);
  assert.doesNotMatch(await publica.text() + await directa.text(), /contenido secreto/); paso(`sin enlace firmado no se puede bajar (${publica.status} y ${directa.status})`);
  const corta = await signedDeliveryUrl(SLUG, RUTA, 'x.txt', 1);
  await new Promise((r) => setTimeout(r, 2500));
  assert.notEqual((await fetch(corta)).status, 200); paso('un enlace firmado vencido deja de funcionar');
  assert.throws(() => storagePath(SLUG, '../otro/archivo.txt')); assert.throws(() => storagePath('../x', RUTA)); paso('rutas tramposas se rechazan');

  server = spawn(process.execPath, ['server/dev.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '', PAYMENTS_MODE: '', RESEND_API_KEY: '', MP_ACCESS_TOKEN: '' } });
  server.stdout.on('data', (d) => (salida += d)); server.stderr.on('data', (d) => (salida += d));
  for (let i = 0; i < 100 && !salida.includes('Listo en'); i++) await new Promise((r) => setTimeout(r, 100));

  console.log('B. Compra y descarga');
  const email = `qa-entrega-${Date.now().toString(36)}@ejemplo.cl`;
  const co = await (await fetch(`${API}/api/checkout`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: SLUG, name: 'QA Entrega', email, country: 'CL', gateway: 'mercadopago', session_id: 'qa-entrega', landing_url: `${API}/l/${SLUG}/` }) })).json();
  const code = co.redirect.split('o=')[1];
  const { data: o } = await db.from('orders').select('id, download_token, is_test').eq('access_code', code).single();
  assert.equal(o.is_test, true);
  const bajar = () => fetch(`${API}/api/access/descargar?t=${o.download_token}&id=${ID}`, { redirect: 'manual' });
  assert.equal((await bajar()).status, 404); paso('sin pagar no hay descarga');
  await fetch(`${API}/api/demo/pay`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ o: code, outcome: 'approved' }) });
  const acc = await (await fetch(`${API}/api/access?t=${o.download_token}`)).json();
  assert.equal(acc.items[0].entregables[0].id, ID);
  assert.doesNotMatch(JSON.stringify(acc), /privado|archivo-de-prueba/); paso('la página de acceso lista el archivo sin revelar dónde está guardado');
  const r = await bajar();
  assert.equal(r.status, 302);
  const destino = r.headers.get('location');
  assert.match(destino, /\/storage\/v1\/object\/sign\/entregas\//);
  const archivo = await fetch(destino);
  assert.equal(await archivo.text(), CONTENIDO);
  assert.match(archivo.headers.get('content-disposition') || '', /attachment/); paso('pagada: la descarga llega desde Supabase con un enlace firmado');
  assert.equal((await fetch(`${API}/api/access/descargar?t=${o.download_token}&id=otro`, { redirect: 'manual' })).status, 404); paso('no se puede pedir un archivo que no se compró');

  console.log('C. Reembolso');
  await db.from('orders').update({ payment_status: 'refunded' }).eq('id', o.id);
  assert.equal((await bajar()).status, 404);
  assert.equal((await fetch(`${API}/api/access?t=${o.download_token}`)).status, 404); paso('reembolsada: se cortan el acceso y la descarga');
  console.log('\nTodo bien: la entrega desde Supabase funciona.');
} catch (e) { fallo = e; console.error('\nFALLÓ:', e.message, '\n' + salida.slice(-800)); }
finally {
  server?.kill();
  await db.storage.from('entregas').remove([storagePath(SLUG, RUTA)]);
  await db.from('products').update({ status: 'archived' }).eq('slug', SLUG);
  await rm(DIR, { recursive: true, force: true });
}
process.exit(fallo ? 1 : 0);
