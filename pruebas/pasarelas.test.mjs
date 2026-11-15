// Pruebas de la capa de pasarelas: firma del aviso, cuerpo del pago y decisiones de estado.
// No usan internet ni la base de datos. Uso: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

process.env.MP_WEBHOOK_SECRET = 'clave-de-prueba';
delete process.env.PAYMENTS_MODE;
const mp = await import('../api/pasarelas/mercadopago.mjs');
const { decide } = await import('../api/pasarelas/index.mjs');

const firmar = (id, ts, requestId = 'req-1', secret = 'clave-de-prueba') =>
  createHmac('sha256', secret).update(`id:${id};${requestId ? `request-id:${requestId};` : ''}ts:${ts};`).digest('hex');
const aviso = ({ id = '123456', ts = Math.floor(Date.now() / 1000), v1, requestId = 'req-1', enUrl = true } = {}) => ({
  url: `https://api.ejemplo.cl/api/webhooks/mercadopago?source_news=webhooks${enUrl ? `&data.id=${id}&type=payment` : ''}`,
  headers: new Headers({ 'x-signature': `ts=${ts},v1=${v1 ?? firmar(String(id).toLowerCase(), ts, requestId)}`, ...(requestId ? { 'x-request-id': requestId } : {}) }),
  body: { type: 'payment', data: { id } },
});

test('aviso con firma válida se acepta', () => {
  assert.deepEqual(mp.verifyWebhook(aviso()), { ok: true, paymentId: '123456', type: 'payment' });
  assert.equal(mp.verifyWebhook(aviso({ enUrl: false })).ok, true, 'id solo en el cuerpo');
  assert.equal(mp.verifyWebhook(aviso({ ts: Date.now() })).ok, true, 'ts en milisegundos');
  assert.equal(mp.verifyWebhook(aviso({ id: 'ABC123' })).ok, true, 'id con letras se firma en minúsculas');
  assert.equal(mp.verifyWebhook(aviso({ requestId: '' })).ok, true, 'sin x-request-id');
});

test('aviso con firma inválida, incompleto o antiguo se rechaza', () => {
  assert.equal(mp.verifyWebhook(aviso({ v1: 'a'.repeat(64) })).status, 401);
  assert.equal(mp.verifyWebhook(aviso({ v1: firmar('123456', 1, 'req-1', 'otra-clave') })).status, 401);
  assert.equal(mp.verifyWebhook(aviso({ v1: 'corta' })).status, 401);
  const otroPago = aviso(); otroPago.url = otroPago.url.replace('123456', '999999');
  assert.equal(mp.verifyWebhook(otroPago).status, 401, 'firma de otro pago');
  const sinFirma = aviso(); sinFirma.headers.delete('x-signature');
  assert.equal(mp.verifyWebhook(sinFirma).status, 400);
  assert.equal(mp.verifyWebhook(aviso({ ts: Math.floor(Date.now() / 1000) - 4 * 24 * 3600 })).status, 401, 'aviso de hace 4 días');
});

test('sin clave secreta configurada no se acepta ningún aviso', () => {
  const guardada = process.env.MP_WEBHOOK_SECRET;
  delete process.env.MP_WEBHOOK_SECRET;
  assert.equal(mp.verifyWebhook(aviso()).ok, false);
  process.env.MP_WEBHOOK_SECRET = guardada;
});

const orden = {
  id: 'uuid-1', access_code: 'abcdef0123456789abcdef01', email: 'ana@ejemplo.cl', name: 'Ana', currency: 'CLP', total: 32980, payment_status: 'pending',
  items: [{ id: 'metodo-temple', nombre: 'Método Temple', tipo: 'principal', precio: 24990 }, { id: 'audios', nombre: 'Audios', tipo: 'incluido', precio: 0 }, { id: 'pareja', nombre: 'Temple para dos', tipo: 'adicional', precio: 7990 }],
};

test('el pago se crea con el monto de la orden y sin ítems gratis', () => {
  const b = mp.preferenceBody({ order: orden, slug: 'metodo-temple', returnUrl: 'https://temple.ejemplo.cl/gracias.html?o=abc', notificationBase: 'https://api.ejemplo.cl/' });
  assert.equal(b.items.length, 2);
  assert.equal(b.items.reduce((s, i) => s + i.unit_price * i.quantity, 0), orden.total);
  assert.ok(b.items.every((i) => i.currency_id === 'CLP'));
  assert.equal(b.external_reference, orden.access_code);
  assert.equal(b.auto_return, 'approved');
  assert.equal(b.notification_url, 'https://api.ejemplo.cl/api/webhooks/mercadopago?source_news=webhooks');
  assert.equal(b.back_urls.success, 'https://temple.ejemplo.cl/gracias.html?o=abc');
});

test('en local no se pide vuelta automática ni aviso (Mercado Pago rechaza localhost)', () => {
  const b = mp.preferenceBody({ order: orden, slug: 'x', returnUrl: 'http://localhost:4321/gracias.html?o=abc', notificationBase: undefined });
  assert.equal('auto_return' in b, false);
  assert.equal('notification_url' in b, false);
  assert.equal('notification_url' in mp.preferenceBody({ order: orden, slug: 'x', returnUrl: 'http://localhost/x', notificationBase: 'https://localhost:4321' }), false);
});

test('el correo del comprador solo se envía a Mercado Pago en modo real', () => {
  const args = { order: orden, slug: 'x', returnUrl: 'https://temple.ejemplo.cl/gracias.html?o=abc' };
  assert.equal('payer' in mp.preferenceBody(args), false, 'en prueba no va');
  process.env.PAYMENTS_MODE = 'live';
  assert.equal(mp.preferenceBody(args).payer.email, orden.email);
  delete process.env.PAYMENTS_MODE;
});

test('el pago normalizado no guarda datos de tarjeta', () => {
  const n = mp.normalize({ id: 55, status: 'in_process', external_reference: 'ref', transaction_amount: 1000, currency_id: 'CLP', live_mode: false, card: { last_four_digits: '1234', cardholder: { name: 'ANA' } }, payer: { email: 'x@y.cl' } });
  assert.equal(n.status, 'pending');
  assert.equal(n.id, '55');
  assert.doesNotMatch(JSON.stringify(n), /1234|cardholder|x@y\.cl/);
  assert.equal(mp.normalize({ id: 1, status: 'charged_back' }).status, 'refunded');
});

test('decisiones de estado según el pago', () => {
  const pago = (extra = {}) => ({ id: '1', status: 'approved', reference: orden.access_code, amount: 32980, currency: 'CLP', live: false, ...extra });
  const con = (estado) => ({ ...orden, payment_status: estado });
  const d = (o, p, live = false) => decide(o, p, { live }).action;
  assert.equal(d(orden, pago()), 'paid');
  assert.equal(d(con('failed'), pago()), 'paid', 'un pago rechazado se puede reintentar');
  assert.equal(d(con('paid'), pago()), 'none', 'aviso repetido');
  assert.equal(d(con('refunded'), pago()), 'none', 'una orden reembolsada no se reactiva');
  assert.equal(d(orden, pago({ status: 'pending' })), 'none');
  assert.equal(d(orden, pago({ status: 'rejected' })), 'failed');
  assert.equal(d(con('paid'), pago({ status: 'rejected' })), 'none', 'un rechazo tardío no quita un pago aprobado');
  assert.equal(d(con('paid'), pago({ status: 'refunded' })), 'refunded');
  assert.equal(d(orden, pago({ status: 'refunded' })), 'none');
  // Pagos que no se aceptan
  assert.equal(d(orden, pago({ amount: 100 })), 'alert', 'monto alterado');
  assert.equal(d(orden, pago({ currency: 'USD' })), 'alert');
  assert.equal(d(orden, pago({ reference: 'otra-orden' })), 'alert');
  assert.equal(d(orden, pago({ live: false }), true), 'alert', 'pago de prueba en modo real');
  assert.equal(d(orden, pago({ live: true }), false), 'paid', 'las credenciales de prueba de Mercado Pago informan live_mode = true');
  assert.equal(d(orden, pago({ live: true }), true), 'paid');
});
