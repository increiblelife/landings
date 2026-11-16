// Compra de prueba de una landing real, de punta a punta: checkout con todos los adicionales,
// pago simulado, página de acceso y descarga de cada archivo desde el depósito privado.
// Usa la base de PRUEBAS y deja una orden de prueba (correo @ejemplo.cl). No envía correos reales.
// Uso: npm run test:compra            (Temple)      npm run test:compra -- <slug>
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SLUG = process.argv[2] || 'metodo-temple';
const PORT = 5100 + Math.floor(Math.random() * 90), API = `http://127.0.0.1:${PORT}`;
// Sin token de Mercado Pago el servidor usa el pago de demostración: así la prueba no depende de una tarjeta.
const server = spawn(process.execPath, ['server/dev.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '', PAYMENTS_MODE: '', RESEND_API_KEY: '', MP_ACCESS_TOKEN: '', DEFAULT_LANDING: SLUG } });
let salida = ''; server.stdout.on('data', (d) => (salida += d)); server.stderr.on('data', (d) => (salida += d));
for (let i = 0; i < 100 && !salida.includes('Listo en'); i++) await new Promise((r) => setTimeout(r, 100));
const j = async (u, o) => { const r = await fetch(API + u, o); return { status: r.status, body: await r.json().catch(() => null) }; };
const post = (u, b) => j(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
let fallo = null;
try {
  const prod = await j(`/api/product?slug=${SLUG}`);
  assert.equal(prod.status, 200, 'el producto no está registrado para vender');
  const extras = prod.body.bonuses.map((b) => b.id);
  console.log(`Producto: ${prod.body.name} · $${prod.body.price.toLocaleString('es-CL')} · medios de pago: ${prod.body.gateways.map((g) => g.label).join(', ')} · adicionales: ${extras.join(', ') || 'ninguno'}`);
  const otroPais = await j(`/api/product?slug=${SLUG}&country=AR`);
  console.log(`Medios de pago fuera de Chile: ${otroPais.body.gateways.map((g) => g.label).join(', ') || 'ninguno (solo Chile)'}`);
  const gw = prod.body.gateways[0].id;
  const co = await post('/api/checkout', { slug: SLUG, name: 'QA Compra', email: `qa-compra-${Date.now().toString(36)}@ejemplo.cl`, country: 'CL', gateway: gw, adicionales: extras, session_id: 'qa-compra', landing_url: `${API}/` });
  assert.equal(co.status, 200, JSON.stringify(co.body));
  const code = co.body.redirect.split('o=')[1];
  const antes = await j(`/api/order?o=${code}`);
  const esperado = prod.body.price + prod.body.bonuses.reduce((n, b) => n + b.price, 0) + (prod.body.shipping || 0);
  assert.equal(antes.body.total, esperado); console.log(`  ✓ orden n.º ${co.body.order_number} por $${antes.body.total.toLocaleString('es-CL')} (${antes.body.items.map((i) => i.nombre).join(' + ')})`);
  assert.equal((await post('/api/demo/pay', { o: code, outcome: 'approved' })).status, 200);
  const pagada = await j(`/api/order?o=${code}`);
  assert.equal(pagada.body.payment_status, 'paid'); assert.ok(pagada.body.access_url); console.log('  ✓ pago aprobado: la página de gracias ofrece el acceso');
  const t = pagada.body.access_url.split('t=')[1];
  const acc = await j(`/api/access?t=${t}`);
  let archivos = 0;
  for (const grupo of acc.body.items) {
    for (const e of grupo.entregables) {
      if (e.tipo !== 'archivo') { console.log(`  ✓ ${grupo.nombre}: enlace "${e.nombre}"`); continue; }
      const d = await fetch(`${API}/api/access/descargar?t=${t}&id=${e.id}`);
      const bytes = (await d.arrayBuffer()).byteLength;
      assert.equal(d.status, 200, `no se pudo descargar ${e.nombre}`); assert.ok(bytes > 1000, `${e.nombre} llegó vacío`);
      assert.match(d.url, /\/storage\/v1\/object\/sign\//, `${e.nombre} no vino del depósito privado`);
      archivos++; console.log(`  ✓ ${grupo.nombre}: descarga "${e.nombre}" (${(bytes / 1048576).toFixed(1)} MB)`);
    }
    if (!grupo.entregables.length) console.log(`  · ${grupo.nombre}: no entrega archivos`);
  }
  const sinNada = acc.body.items.filter((g) => !g.entregables.length).map((g) => g.nombre);
  assert.deepEqual(sinNada, [], `Estos ítems cobrados no entregan nada: ${sinNada.join(', ')}`);
  assert.equal((await fetch(`${API}/api/access?t=00000000-0000-4000-8000-000000000000`)).status, 404); console.log('  ✓ con una clave inventada la página de acceso no abre');
  console.log(`\nTodo bien: ${archivos} archivo(s) entregados.`);
} catch (e) { fallo = e; console.error('\nFALLÓ:', e.message, '\n' + salida.slice(-600)); }
finally { server.kill(); }
process.exit(fallo ? 1 : 0);
