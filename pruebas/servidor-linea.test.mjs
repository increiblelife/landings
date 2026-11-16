// Prueba del servidor en línea (server/prod.mjs): que solo exponga la API de ventas,
// que no arranque mal configurado y que frene abusos. Usa claves falsas y no toca la base. Uso: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 5300 + Math.floor(Math.random() * 300), API = `http://127.0.0.1:${PORT}`;
const LANDING = 'https://temple.ejemplo.cl';
const BASE = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, PORT: String(PORT), HOST: '127.0.0.1', SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SECRET_KEY: 'clave-falsa', PAYMENTS_MODE: 'live', MP_ACCESS_TOKEN: 'APP_USR-falso', API_PUBLIC_URL: 'https://api.ejemplo.cl', LANDING_ORIGINS: `${LANDING}, https://otra.ejemplo.cl/` };
const arrancar = (env) => new Promise((resolve) => {
  const p = spawn(process.execPath, ['server/prod.mjs'], { cwd: ROOT, env });
  let out = ''; p.stdout.on('data', (d) => { out += d; if (out.includes('en línea')) resolve({ p, out: () => out }); }); p.stderr.on('data', (d) => (out += d));
  p.on('exit', (code) => resolve({ p, code, out: () => out }));
});
let server;
before(async () => { server = await arrancar(BASE); assert.equal(server.code, undefined, 'el servidor no arrancó:\n' + server.out()); });
after(() => server?.p.kill());

test('no arranca si falta configuración o está mal', async () => {
  for (const [cambio, esperado] of [[{ MP_ACCESS_TOKEN: '' }, /MP_ACCESS_TOKEN/], [{ SUPABASE_SECRET_KEY: '' }, /SUPABASE_SECRET_KEY/], [{ PAYMENTS_MODE: 'demo' }, /PAYMENTS_MODE/], [{ API_PUBLIC_URL: 'http://api.ejemplo.cl' }, /https/], [{ LANDING_ORIGINS: 'temple.ejemplo.cl' }, /LANDING_ORIGINS/]]) {
    const r = await arrancar({ ...BASE, PORT: String(PORT + 1), ...cambio });
    r.p.kill();
    assert.equal(r.code, 1, `arrancó con ${JSON.stringify(cambio)}`);
    assert.match(r.out(), esperado);
  }
});

test('responde que está viva y no revela nada más', async () => {
  const r = await fetch(API + '/');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, servicio: 'API de ventas', modo: 'live' });
});

test('no expone administración, pago de demostración, modo prueba ni archivos', async () => {
  for (const [metodo, ruta] of [['POST', '/api/admin/order'], ['GET', '/api/admin/builder/landings'], ['POST', '/api/admin/builder/asistente'], ['POST', '/api/demo/pay'], ['POST', '/api/qa/session'], ['GET', '/panel/'], ['GET', '/panel/config.js'], ['GET', '/.env.local'], ['GET', '/l/metodo-temple/producto.json'], ['GET', '/landings/metodo-temple/producto.json'], ['GET', '/_correos/'], ['GET', '/package.json']]) {
    const r = await fetch(API + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: metodo === 'POST' ? '{}' : undefined });
    assert.equal(r.status, 404, `${metodo} ${ruta} respondió ${r.status}`);
    assert.doesNotMatch(await r.text(), /SUPABASE|clave-falsa|APP_USR/);
  }
});

test('solo las landings propias pueden llamar a la API desde el navegador', async () => {
  const propia = await fetch(API + '/api/checkout', { method: 'POST', headers: { origin: LANDING, 'content-type': 'application/json' }, body: 'no-es-json' });
  assert.equal(propia.status, 400);
  assert.equal(propia.headers.get('access-control-allow-origin'), LANDING);
  const ajena = await fetch(API + '/api/checkout', { method: 'POST', headers: { origin: 'https://sitio-ajeno.cl', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(ajena.status, 403);
  assert.equal(ajena.headers.get('access-control-allow-origin'), null);
  const pre = await fetch(API + '/api/checkout', { method: 'OPTIONS', headers: { origin: 'https://otra.ejemplo.cl', 'access-control-request-method': 'POST' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://otra.ejemplo.cl');
  assert.equal((await fetch(API + '/api/checkout', { method: 'OPTIONS', headers: { origin: 'https://sitio-ajeno.cl' } })).status, 403);
});

test('el aviso de Mercado Pago entra sin origen, pero sin firma válida se rechaza', async () => {
  const r = await fetch(API + '/api/webhooks/mercadopago?data.id=123&type=payment', { method: 'POST', headers: { 'content-type': 'application/json', 'x-signature': 'ts=1,v1=abc', 'x-request-id': 'r' }, body: '{"type":"payment","data":{"id":"123"}}' });
  assert.ok([401, 503].includes(r.status), `respondió ${r.status}`);
});

test('frena el exceso de intentos y los cuerpos gigantes', async () => {
  const grande = await fetch(API + '/api/visit', { method: 'POST', headers: { origin: LANDING, 'content-type': 'application/json' }, body: JSON.stringify({ relleno: 'x'.repeat(70 * 1024) }) }).catch(() => ({ status: 413 }));
  assert.equal(grande.status, 413);
  const estados = [];
  for (let i = 0; i < 16; i++) estados.push((await fetch(API + '/api/checkout', { method: 'POST', headers: { origin: LANDING, 'content-type': 'application/json' }, body: 'x' })).status);
  assert.ok(estados.includes(429), 'nunca respondió 429: ' + estados.join(','));
  assert.ok(estados.slice(0, 8).every((s) => s === 400), 'frenó demasiado pronto: ' + estados.join(','));
});

test('el registro no guarda correos ni claves de acceso', async () => {
  await fetch(API + '/api/access?t=11111111-2222-4333-8444-555555555555&correo=persona@ejemplo.cl');
  await new Promise((r) => setTimeout(r, 300));
  assert.doesNotMatch(server.out(), /persona@ejemplo\.cl|11111111-2222|clave-falsa|APP_USR/);
  assert.match(server.out(), /GET \/api\/access \d{3} \d+ms/);
});
