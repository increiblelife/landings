// Prueba de punta a punta del pago con Mercado Pago, sin gastar dinero ni tocar Mercado Pago de verdad.
// Levanta un Mercado Pago de mentira y el servidor local, y compra contra la base de PRUEBAS.
// Todas las órdenes que crea quedan en "Datos de prueba" (correos @ejemplo.cl). No envía correos reales.
// Uso: npm run test:pago
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = 4700 + Math.floor(Math.random() * 200), MP_PORT = PORT + 1000;
const API = `http://127.0.0.1:${PORT}`, SECRET = 'clave-de-prueba-integracion', SLUG = 'metodo-temple';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// ---- Mercado Pago de mentira
const prefs = [], pagos = new Map();
const mpFalso = createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
  const u = new URL(req.url, 'http://x');
  const out = (data, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
  if (req.headers.authorization !== 'Bearer TEST-falso') return out({ message: 'unauthorized' }, 401);
  if (req.method === 'POST' && u.pathname === '/checkout/preferences') { prefs.push(body); return out({ id: `pref-${prefs.length}`, init_point: `http://127.0.0.1:${MP_PORT}/pagar/pref-${prefs.length}` }, 201); }
  if (u.pathname === '/v1/payments/search') return out({ results: [...pagos.values()].filter((p) => p.external_reference === u.searchParams.get('external_reference')) });
  const m = u.pathname.match(/^\/v1\/payments\/(\d+)(\/refunds)?$/);
  if (m && pagos.has(m[1])) { if (m[2]) pagos.get(m[1]).status = 'refunded'; return out(m[2] ? { id: 1 } : pagos.get(m[1]), m[2] ? 201 : 200); }
  out({ message: 'not found' }, 404);
}).listen(MP_PORT, '127.0.0.1');

let nPago = 9000000 + Math.floor(Math.random() * 900000);
const crearPago = (ref, amount, status = 'approved') => { const id = String(++nPago); pagos.set(id, { id: Number(id), status, status_detail: 'x', external_reference: ref, transaction_amount: amount, currency_id: 'CLP', live_mode: false, card: { last_four_digits: '4242' } }); return id; };
const avisar = (id, { firma } = {}) => {
  const ts = Math.floor(Date.now() / 1000);
  const v1 = firma ?? createHmac('sha256', SECRET).update(`id:${id};request-id:r-${id};ts:${ts};`).digest('hex');
  return fetch(`${API}/api/webhooks/mercadopago?source_news=webhooks&data.id=${id}&type=payment`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': `r-${id}` }, body: JSON.stringify({ type: 'payment', data: { id } }) });
};

// ---- Servidor local con claves falsas de Mercado Pago y sin envío real de correos
const server = spawn(process.execPath, ['server/dev.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: '', PAYMENTS_MODE: '', RESEND_API_KEY: '', MP_ACCESS_TOKEN: 'TEST-falso', MP_WEBHOOK_SECRET: SECRET, MP_API_BASE: `http://127.0.0.1:${MP_PORT}`, API_PUBLIC_URL: '', LANDING_ORIGINS: '' } });
let salida = ''; server.stdout.on('data', (d) => (salida += d)); server.stderr.on('data', (d) => (salida += d));
for (let i = 0; i < 100 && !salida.includes('Listo en'); i++) await new Promise((r) => setTimeout(r, 100));

const corrida = Date.now().toString(36);
const comprar = async (quien, adicionales = []) => {
  const r = await fetch(`${API}/api/checkout`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: SLUG, name: `QA ${quien}`, email: `qa-pago-${quien}-${corrida}@ejemplo.cl`, country: 'CL', gateway: 'mercadopago', adicionales, session_id: 'qa-pago', landing_url: `${API}/` }) });
  return { status: r.status, ...(await r.json()) };
};
const orden = async (quien) => (await db.from('orders').select('*').eq('email', `qa-pago-${quien}-${corrida}@ejemplo.cl`).order('created_at')).data;
const eventos = async (id, type) => (await db.from('order_events').select('type, data').eq('order_id', id).eq('type', type)).data.length;
const estado = async (code) => (await fetch(`${API}/api/order?o=${code}`)).json();
const paso = (t) => console.log('  ✓ ' + t);
let fallo = null;

try {
  const prod = await (await fetch(`${API}/api/product?slug=${SLUG}`)).json();
  const adicional = prod.bonuses[0];

  console.log('A. Compra aprobada con un adicional');
  const a1 = await comprar('a', [adicional.id]);
  assert.equal(a1.status, 200, JSON.stringify(a1));
  assert.match(a1.redirect, /\/pagar\/pref-1$/); paso('el checkout manda a pagar a Mercado Pago');
  const [oa] = await orden('a');
  assert.equal(oa.total, prod.price + adicional.price);
  assert.equal(prefs[0].items.reduce((s, i) => s + i.unit_price, 0), oa.total);
  assert.equal(prefs[0].external_reference, oa.access_code);
  assert.equal(oa.is_test, true); paso(`el pago se crea por el total calculado en el servidor (${oa.total} CLP)`);
  const a2 = await comprar('a', [adicional.id]);
  assert.equal(a2.order_number, a1.order_number); assert.equal(a2.redirect, a1.redirect);
  assert.equal((await orden('a')).length, 1); assert.equal(prefs.length, 1); paso('doble clic: una sola orden y un solo pago');

  const pa = crearPago(oa.access_code, oa.total);
  assert.equal((await avisar(pa, { firma: 'f'.repeat(64) })).status, 401);
  assert.equal((await orden('a'))[0].payment_status, 'pending'); paso('aviso con firma inválida: 401 y la orden no cambia');
  const r1 = await avisar(pa); assert.equal(r1.status, 200); assert.equal((await r1.json()).action, 'paid');
  const r2 = await avisar(pa); assert.equal((await r2.json()).action, 'none');
  await Promise.all([avisar(pa), avisar(pa), avisar(pa)]);
  const [oa2] = await orden('a');
  assert.equal(oa2.payment_status, 'paid'); assert.equal(oa2.gateway_payment_id, pa);
  assert.doesNotMatch(JSON.stringify(oa2.gateway_raw), /4242/);
  assert.equal(await eventos(oa.id, 'email_sent'), 1); assert.equal(await eventos(oa.id, 'paid'), 1); paso('aviso repetido 5 veces: pagada una vez y un solo correo');
  const ea = await estado(oa.access_code);
  assert.ok(ea.access_url);
  const token = ea.access_url.split('t=')[1];
  assert.equal((await fetch(`${API}/api/access?t=${token}`)).status, 200); paso('el acceso funciona después de pagar');

  pagos.get(pa).status = 'refunded';
  assert.equal((await (await avisar(pa)).json()).action, 'refunded');
  assert.equal((await orden('a'))[0].payment_status, 'refunded');
  assert.equal((await fetch(`${API}/api/access?t=${token}`)).status, 404); paso('reembolso: la orden queda reembolsada y el acceso se corta');
  pagos.get(pa).status = 'approved';
  assert.equal((await (await avisar(pa)).json()).action, 'none');
  assert.equal((await orden('a'))[0].payment_status, 'refunded'); paso('una orden reembolsada no se reactiva');

  console.log('B. Monto alterado');
  const b1 = await comprar('b'); const [ob] = await orden('b');
  const pb = crearPago(ob.access_code, ob.total - 1000);
  assert.equal((await (await avisar(pb)).json()).action, 'alert'); await avisar(pb);
  assert.equal((await orden('b'))[0].payment_status, 'pending');
  assert.equal(await eventos(ob.id, 'alert'), 1); assert.equal(await eventos(ob.id, 'email_sent'), 0); paso('no se marca pagada, no se envía el acceso y queda una sola alerta');

  console.log('C. Rechazado y luego aprobado');
  await comprar('c'); const [oc] = await orden('c');
  const pc = crearPago(oc.access_code, oc.total, 'rejected');
  assert.equal((await (await avisar(pc)).json()).action, 'failed');
  assert.equal((await estado(oc.access_code)).payment_status, 'failed'); paso('pago rechazado: la orden queda fallida');
  const pc2 = crearPago(oc.access_code, oc.total);
  assert.equal((await (await avisar(pc2)).json()).action, 'paid');
  assert.equal(await eventos(oc.id, 'email_sent'), 1); paso('reintento aprobado: queda pagada');

  console.log('D. Pendiente, y confirmación sin aviso (como en local)');
  await comprar('d'); const [od] = await orden('d');
  const pd = crearPago(od.access_code, od.total, 'in_process');
  assert.equal((await (await avisar(pd)).json()).action, 'none');
  assert.equal((await estado(od.access_code)).payment_status, 'pending'); paso('pago pendiente: la orden sigue pendiente');
  pagos.get(pd).status = 'approved';
  await new Promise((r) => setTimeout(r, 8500));
  assert.equal((await estado(od.access_code)).payment_status, 'paid');
  assert.equal(await eventos(od.id, 'email_sent'), 1); paso('la página de gracias confirma el pago consultando a Mercado Pago');

  console.log('E. Aviso de un pago que no es de este sistema');
  const pe = crearPago('referencia-ajena', 5000);
  const re = await avisar(pe); assert.equal(re.status, 200); assert.equal((await re.json()).ignored, 'sin-orden'); paso('se ignora sin error');
  console.log('\nTodo bien: 5 escenarios pasaron.');
} catch (e) { fallo = e; console.error('\nFALLÓ:', e.message, '\n--- salida del servidor ---\n' + salida.slice(-1500)); }
finally { server.kill(); mpFalso.close(); }
process.exit(fallo ? 1 : 0);
