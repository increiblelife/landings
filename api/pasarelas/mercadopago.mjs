// Mercado Pago · Checkout Pro (Chile).
// Crea un "botón de pago" (preferencia) por orden, valida el aviso firmado y consulta el pago.
// Sin SDK: solo fetch, para que corra igual en Node y en Deno.
import { createHmac, timingSafeEqual } from 'node:crypto';

const env = (k) => (globalThis.Deno ? Deno.env.get(k) : process.env[k]);
const isLive = () => env('PAYMENTS_MODE') === 'live';
// MP_API_BASE solo existe para las pruebas automáticas (un Mercado Pago de mentira). En modo real se ignora.
const apiBase = () => (!isLive() && env('MP_API_BASE')) || 'https://api.mercadopago.com';
const esPublica = (u) => /^https:\/\//i.test(u || '') && !/^https:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(u);

export const id = 'mercadopago';
export const configured = () => !!env('MP_ACCESS_TOKEN');

async function mp(path, { method = 'GET', body, idempotencyKey } = {}) {
  const r = await fetch(apiBase() + path, {
    method,
    headers: {
      authorization: `Bearer ${env('MP_ACCESS_TOKEN')}`,
      'content-type': 'application/json',
      ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    // Nunca se registra el token ni el cuerpo enviado: solo el estado y el mensaje de Mercado Pago.
    const e = new Error(`Mercado Pago respondió ${r.status}: ${String(data.message || data.error || 'sin detalle').slice(0, 200)}`);
    e.status = r.status;
    throw e;
  }
  return data;
}

// Cuerpo de la preferencia. Función pura para poder probarla.
export function preferenceBody({ order, slug, returnUrl, notificationBase, statementDescriptor, now = Date.now() }) {
  const charged = (order.items || []).filter((i) => i.precio > 0);
  return {
    items: charged.map((i) => ({ id: String(i.id).slice(0, 60), title: String(i.nombre).slice(0, 250), quantity: 1, unit_price: i.precio, currency_id: order.currency })),
    // En modo de prueba no se envía el correo del comprador: Mercado Pago rechaza el pago
    // ("e-mail corporativo") si ese correo es de una cuenta real y quien paga es un usuario de prueba.
    ...(isLive() ? { payer: { email: order.email, name: order.name } } : {}),
    external_reference: order.access_code,
    back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
    // Mercado Pago rechaza auto_return cuando la vuelta es a localhost.
    ...(esPublica(returnUrl) ? { auto_return: 'approved' } : {}),
    // El aviso solo puede llegar a una dirección pública con HTTPS.
    ...(esPublica(notificationBase) ? { notification_url: `${notificationBase.replace(/\/$/, '')}/api/webhooks/mercadopago?source_news=webhooks` } : {}),
    ...(statementDescriptor ? { statement_descriptor: statementDescriptor.slice(0, 22) } : {}),
    expires: true,
    expiration_date_to: new Date(now + 48 * 3600 * 1000).toISOString(),
    metadata: { order_id: order.id, slug },
  };
}

// Crea el pago y devuelve a dónde mandar a la persona.
export async function createPayment(args) {
  const pref = await mp('/checkout/preferences', { method: 'POST', body: preferenceBody(args), idempotencyKey: args.order.access_code });
  // Siempre init_point: el modo (prueba o real) lo define el token, no la dirección.
  if (!pref.init_point) throw new Error('Mercado Pago no devolvió la dirección de pago');
  return { redirect: pref.init_point, preferenceId: pref.id };
}

// Valida la firma del aviso. Devuelve { ok, status, paymentId, type }.
export function verifyWebhook({ url, headers, body, now = Date.now() }) {
  const secret = env('MP_WEBHOOK_SECRET');
  if (!secret) return { ok: false, status: 503, reason: 'sin-clave' };
  const u = new URL(url);
  const dataId = String(u.searchParams.get('data.id') || body?.data?.id || '');
  const type = u.searchParams.get('type') || body?.type || u.searchParams.get('topic') || '';
  const requestId = headers.get('x-request-id') || '';
  const parts = Object.fromEntries((headers.get('x-signature') || '').split(',').map((p) => p.split('=').map((s) => s.trim())).filter((p) => p.length === 2));
  if (!parts.ts || !parts.v1 || !dataId) return { ok: false, status: 400, reason: 'incompleto' };
  // Mercado Pago firma con el id en minúsculas cuando trae letras.
  const manifest = `id:${dataId.toLowerCase()};${requestId ? `request-id:${requestId};` : ''}ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(parts.v1).toLowerCase());
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401, reason: 'firma' };
  // ts llega en segundos o en milisegundos. Un aviso de hace más de 3 días no se acepta.
  const ts = Number(parts.ts) > 1e12 ? Number(parts.ts) : Number(parts.ts) * 1000;
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 3 * 24 * 3600 * 1000) return { ok: false, status: 401, reason: 'antiguo' };
  return { ok: true, paymentId: dataId, type };
}

const STATUS = { approved: 'approved', authorized: 'pending', pending: 'pending', in_process: 'pending', in_mediation: 'pending', rejected: 'rejected', cancelled: 'cancelled', refunded: 'refunded', charged_back: 'refunded' };

// Pago en formato común a todas las pasarelas. Sin datos de tarjeta.
export function normalize(p) {
  return {
    id: String(p.id), status: STATUS[p.status] || 'unknown', reference: p.external_reference || null,
    amount: Number(p.transaction_amount), currency: p.currency_id, live: p.live_mode === true,
    refundedAmount: Number(p.transaction_amount_refunded || 0),
    raw: { id: p.id, status: p.status, status_detail: p.status_detail, payment_type_id: p.payment_type_id, payment_method_id: p.payment_method_id, installments: p.installments, transaction_amount: p.transaction_amount, currency_id: p.currency_id, live_mode: p.live_mode, date_approved: p.date_approved, external_reference: p.external_reference },
  };
}

export async function fetchPayment(paymentId) {
  if (!/^\d{1,30}$/.test(String(paymentId))) throw new Error('Identificador de pago inválido');
  return normalize(await mp(`/v1/payments/${paymentId}`));
}

// Pagos de una orden, por su código. Sirve cuando el aviso no puede llegar (en local).
export async function findPayments(reference) {
  const out = await mp(`/v1/payments/search?external_reference=${encodeURIComponent(reference)}&sort=date_created&criteria=desc&limit=10`);
  return (out.results || []).map(normalize);
}

// Devuelve todo el dinero del pago.
export async function refund(paymentId, idempotencyKey) {
  if (!/^\d{1,30}$/.test(String(paymentId))) throw new Error('Identificador de pago inválido');
  return mp(`/v1/payments/${paymentId}/refunds`, { method: 'POST', body: {}, idempotencyKey });
}
