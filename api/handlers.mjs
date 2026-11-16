// API del sistema central. Cada manejador recibe un Request estándar y devuelve un Response,
// así el mismo código corre en el servidor local (Node) y después en Supabase Edge Functions (Deno).
import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { templates, sendEmail, loadLanding } from './email.mjs';
import { gateways, decide } from './pasarelas/index.mjs';
import { signedDeliveryUrl } from './almacen.mjs';

const env = (k) => (globalThis.Deno ? Deno.env.get(k) : process.env[k]);
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), { auth: { persistSession: false } });

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const bad = (msg, status = 400) => json({ error: msg }, status);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) || null : null);
const ATTR = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ttclid'];
const GATEWAY_LABEL = { mercadopago: 'Mercado Pago', flow: 'Flow', stripe: 'Tarjeta internacional', paypal: 'PayPal', transfer: 'Transferencia bancaria', test: 'Prueba' };

const siteUrl = (req) => env('SITE_URL') || new URL(req.url).origin;
// En modo real (PAYMENTS_MODE=live) el navegador no decide si una orden es de prueba: solo el producto marcado como prueba lo es.
const isLive = () => env('PAYMENTS_MODE') === 'live';
const isTestRequest = (req, body) => !isLive() && (body.test === true || new URL(req.url).searchParams.get('prueba') === '1' || req.headers.get('x-test') === '1');

// Envía el correo que corresponde y lo deja en el historial de la orden. Nunca rompe el flujo de pago.
async function notify(orderId, kind, req) {
  const { data: o } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!o) return;
  const { data: product } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  const landing = await loadLanding(product?.slug);
  const t = templates[kind](o, siteUrl(req), landing);
  try {
    const r = await sendEmail({ to: o.email, subject: t.subject, html: t.html, tag: kind });
    await db.from('order_events').insert({ order_id: o.id, type: 'email_sent', message: `Correo enviado: ${t.subject}`, data: { kind, id: r.id } });
  } catch (e) {
    await db.from('order_events').insert({ order_id: o.id, type: 'email_failed', message: `No se pudo enviar el correo (${kind})`, data: { error: e.message } });
  }
}
// Correo de despacho con el número de seguimiento.
async function notifyShipped(o, envio, req) {
  const { data: product } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  const t = templates.shipped({ ...o, envio }, siteUrl(req), await loadLanding(product?.slug));
  try {
    const r = await sendEmail({ to: o.email, subject: t.subject, html: t.html, tag: 'shipped' });
    await db.from('order_events').insert({ order_id: o.id, type: 'email_sent', public: true, message: `Enviado con ${envio.carrier || 'transportista'} · seguimiento ${envio.tracking_number}`, data: { kind: 'shipped', id: r.id } });
  } catch (e) {
    await db.from('order_events').insert({ order_id: o.id, type: 'email_failed', message: 'No se pudo enviar el correo de despacho', data: { error: e.message } });
  }
}
const paidEmail = (o) => (o.product_type === 'digital' ? 'access' : 'confirmation');

// Cambia el estado del pago solo si la orden está en uno de los estados permitidos.
// La base hace la comprobación y el cambio en un solo paso, así dos avisos simultáneos no pasan los dos.
// Devuelve true si esta llamada hizo el cambio.
async function transition(orderId, from, patch) {
  const { data, error } = await db.from('orders').update(patch).eq('id', orderId).in('payment_status', from).select('id');
  if (error) throw new Error(error.message);
  return data.length === 1;
}

// Marca una orden como pagada (pasarela, demo o panel) y envía el correo una sola vez.
// Una orden reembolsada nunca vuelve a quedar pagada. Devuelve false si ya estaba procesada.
async function markPaid(o, patch, req) {
  const changed = await transition(o.id, ['pending', 'failed', 'cancelled'], {
    payment_status: 'paid', paid_at: new Date().toISOString(),
    ...(o.product_type === 'digital' ? { fulfillment_status: 'delivered_digital', delivered_at: new Date().toISOString() } : {}),
    ...patch,
  });
  if (changed) await notify(o.id, paidEmail(o), req);
  return changed;
}

// Aplica a una orden lo que informa la pasarela sobre un pago. Se puede llamar muchas veces con el mismo pago.
async function applyPayment(o, pay, req) {
  const d = decide(o, pay, { live: isLive() });
  const base = { gateway_payment_id: pay.id, gateway_raw: pay.raw };
  if (d.action === 'paid') {
    // El evento "Pago confirmado" lo registra la base al cambiar el estado (disparador on_order_paid).
    await markPaid(o, base, req);
  } else if (d.action === 'failed') {
    if (await transition(o.id, ['pending'], { payment_status: 'failed', ...base })) await db.from('order_events').insert({ order_id: o.id, type: 'failed', public: true, message: 'Pago rechazado', data: { payment_id: pay.id, detail: pay.raw.status_detail } });
  } else if (d.action === 'refunded') {
    // Al quedar reembolsada, el acceso y las descargas dejan de funcionar (exigen estado "pagada").
    if (await transition(o.id, ['paid'], { payment_status: 'refunded', refunded_at: new Date().toISOString(), gateway_raw: pay.raw })) await db.from('order_events').insert({ order_id: o.id, type: 'refunded', message: 'Reembolso confirmado por la pasarela. Acceso cortado.', data: { payment_id: pay.id } });
  } else if (d.action === 'alert') {
    // Una sola alerta por pago, aunque el aviso se repita.
    const { data: prev } = await db.from('order_events').select('id').eq('order_id', o.id).eq('type', 'alert').contains('data', { payment_id: pay.id }).limit(1);
    if (!prev?.length) await db.from('order_events').insert({ order_id: o.id, type: 'alert', message: `Pago no aceptado: ${d.reason}`, data: { payment_id: pay.id, status: pay.raw.status } });
  }
  return d.action;
}

// Consulta en la pasarela los pagos de una orden pendiente. Respaldo para cuando el aviso no llega (en local).
const lastLookup = new Map();
async function reconcile(o, req) {
  const gw = gateways[o.gateway];
  if (!gw?.configured() || o.payment_status !== 'pending' || !o.gateway_preference_id) return o;
  if (Date.now() - (lastLookup.get(o.id) || 0) < 8000) return o;
  lastLookup.set(o.id, Date.now());
  if (lastLookup.size > 5000) lastLookup.clear();
  try {
    const pays = await gw.findPayments(o.access_code);
    const pay = pays.find((p) => p.status === 'approved') || pays[0];
    if (pay) await applyPayment(o, pay, req);
  } catch (e) { console.error('No se pudo consultar el pago:', e.message); }
  const { data } = await db.from('orders').select('*').eq('id', o.id).single();
  return data || o;
}

async function getProduct(slug) {
  const { data } = await db.from('products').select('*').eq('slug', slug).eq('status', 'active').maybeSingle();
  return data;
}
const currencyFor = (country) => (country === 'CL' ? 'CLP' : 'USD');
// Costo de envío de un producto físico (0 = envío gratis). Los digitales no tienen envío.
const shippingFor = (p, cur) => { const v = p.type === 'physical' ? p.content?.shipping?.[cur] : 0; return Number.isSafeInteger(v) && v > 0 ? v : 0; };
const gatewaysFor = (p, country) => (country === 'CL' ? p.gateways_cl : p.gateways_intl);

// GET /api/product?slug=… — precio y pasarelas según el país, para el checkout.
export async function product(req) {
  const url = new URL(req.url);
  const p = await getProduct(url.searchParams.get('slug'));
  if (!p) return bad('Producto no encontrado', 404);
  const country = (url.searchParams.get('country') || 'CL').toUpperCase();
  const cur = currencyFor(country);
  return json({
    slug: p.slug, name: p.name, type: p.type, currency: cur, shipping: shippingFor(p, cur),
    price: p.prices[cur]?.price, compare_at: p.prices[cur]?.compare_at,
    bonuses: (p.bonuses || []).filter(b => b.activo && b.tipo === 'adicional').map(b => ({ id: b.id, nombre: b.nombre, descripcion: b.descripcion, imagen: b.imagen, tipo: b.tipo, price: b.precio?.[cur] })),
    gateways: gatewaysFor(p, country).map((g) => ({ id: g, label: GATEWAY_LABEL[g] })),
  });
}

// POST /api/visit — registra un evento del embudo (vista, clic, checkout iniciado…).
export async function visit(req) {
  const b = await req.json().catch(() => ({}));
  const p = await getProduct(b.slug);
  if (!p || !b.session_id) return bad('Datos incompletos');
  const row = { is_test: isTestRequest(req, b) || p.is_test, product_id: p.id, session_id: clean(b.session_id, 64), event: b.event, referrer: clean(b.referrer, 500), path: clean(b.path, 300), device: b.device };
  for (const k of ATTR) row[k] = clean(b.attribution?.[k], 300);
  const { error } = await db.from('visits').insert(row);
  return error ? bad(error.message) : json({ ok: true });
}

// POST /api/checkout — valida, crea cliente y orden pendiente, y devuelve a dónde ir a pagar.
export async function checkout(req) {
  const b = await req.json().catch(() => null);
  if (!b) return bad('Solicitud inválida');
  const p = await getProduct(b.slug);
  if (!p) return bad('Producto no disponible', 404);

  const country = clean(b.country, 2)?.toUpperCase();
  const name = clean(b.name, 120), email = clean(b.email, 200)?.toLowerCase();
  if (!name) return bad('Falta tu nombre');
  if (!email || !EMAIL.test(email)) return bad('Revisa tu correo');
  if (!country) return bad('Elige tu país');
  const allowed = gatewaysFor(p, country);
  if (!allowed.includes(b.gateway)) return bad('Medio de pago no disponible para tu país');

  const ship = {};
  if (p.type === 'physical') {
    if (country !== 'CL') return bad('Por ahora solo enviamos dentro de Chile');
    for (const k of ['ship_address1', 'ship_city', 'ship_region']) if (!clean(b[k])) return bad('Completa la dirección de envío');
    if (!clean(b.phone, 40)) return bad('Déjanos un teléfono para coordinar la entrega');
    for (const k of ['ship_address1', 'ship_address2', 'ship_city', 'ship_region', 'ship_postal_code', 'ship_notes']) ship[k] = clean(b[k], 300);
  }

  const cur = currencyFor(country);
  const price = p.prices[cur]?.price;
  if (!price) return bad('Precio no configurado para tu moneda');

  const selected = new Set(Array.isArray(b.adicionales) ? b.adicionales : []);
  const bonuses = (p.bonuses || []).filter(item => item.activo && (item.tipo === 'incluido' || (item.tipo === 'adicional' && selected.has(item.id))));
  const items = [{ id: p.slug, nombre: p.name, tipo: 'principal', precio: price, moneda: cur }];
  for (const item of bonuses) {
    const amount = item.tipo === 'incluido' ? 0 : item.precio?.[cur];
    if (!Number.isSafeInteger(amount) || amount < 0) return bad('Precio de adicional no configurado', 500);
    items.push({ id: item.id, nombre: item.nombre, tipo: item.tipo, precio: amount, moneda: cur, entrega: item.entrega || '' });
  }
  const shipping = shippingFor(p, cur);
  if (shipping) items.push({ id: 'envio', nombre: 'Envío', tipo: 'envio', precio: shipping, moneda: cur });
  const total = items.reduce((sum, item) => sum + item.precio, 0);
  if (!Number.isSafeInteger(total)) return bad('Total inválido', 500);

  // Las pasarelas distintas de transferencia aún redirigen a pago-demo.
  // En local (sin modo real) lo que no es transferencia se paga en pago-demo, asi que es de prueba.
  const isTest = p.is_test || (!isLive() && (isTestRequest(req, b) || b.gateway !== 'transfer' || email.endsWith('@ejemplo.cl')));
  // Un cliente por correo y entorno.
  const { data: existing } = await db.from('customers').select('id').ilike('email', email).eq('is_test', isTest).maybeSingle();
  let customerId = existing?.id;
  const custData = { name, phone: clean(b.phone, 40), country, tax_id: clean(b.tax_id, 20), accepts_marketing: !!b.accepts_marketing };
  // Si el correo ya existe no se tocan sus datos: cualquiera puede escribir el correo de otra persona.
  // Los datos de esta compra quedan guardados en la orden.
  if (!customerId) {
    const { data: c, error } = await db.from('customers').insert({ email, is_test: isTest, ...custData }).select('id').single();
    if (error) return bad('No pudimos registrar tus datos', 500);
    customerId = c.id;
  }

  // Mismo checkout repetido (doble clic, reintento) dentro de 10 minutos = misma orden.
  const idempotencyKey = createHash('sha256').update([p.id, isTest, email, country, b.gateway, total, items.map((i) => i.id).join(','), Math.floor(Date.now() / 600000)].join('|')).digest('hex');
  const order = {
    idempotency_key: idempotencyKey,
    is_test: isTest, product_id: p.id, customer_id: customerId, product_name: p.name, product_type: p.type,
    quantity: 1, currency: cur, subtotal: total, total, items, gateway: b.gateway,
    email, name, phone: custData.phone, country, tax_id: custData.tax_id, ...ship,
    referrer: clean(b.referrer, 500), landing_url: clean(b.landing_url, 500), session_id: clean(b.session_id, 64),
    user_agent: clean(req.headers.get('user-agent'), 300),
    fulfillment_status: 'unfulfilled',
  };
  for (const k of ATTR) order[k] = clean(b.attribution?.[k], 300);

  const gw = gateways[b.gateway];
  if (isLive() && b.gateway !== 'transfer' && !gw?.configured()) return bad('Este medio de pago no está disponible por ahora. Elige otro.', 503);

  let { data: o, error } = await db.from('orders').insert(order).select('*').single();
  const repeated = error?.code === '23505';
  if (repeated) ({ data: o, error } = await db.from('orders').select('*').eq('idempotency_key', idempotencyKey).maybeSingle());
  if (error || !o) return bad('No pudimos crear tu orden', 500);
  const thanks = `/gracias.html?o=${o.access_code}`;
  if (repeated) {
    // La orden ya existía: no se crea otra ni se repite el correo.
    if (o.payment_status !== 'pending' || o.gateway === 'transfer') return json({ order_number: o.order_number, redirect: thanks });
    if (o.gateway_checkout_url) return json({ order_number: o.order_number, redirect: o.gateway_checkout_url });
  } else {
    await db.from('order_events').insert({ order_id: o.id, type: 'created', public: true, message: 'Orden recibida', data: { gateway: b.gateway } });
    if (b.gateway === 'transfer') await notify(o.id, 'transfer', req);
  }
  if (b.gateway === 'transfer') return json({ order_number: o.order_number, redirect: thanks });

  // Pasarela real: se crea el pago con el monto calculado aquí y la persona va a pagar allá.
  if (gw?.configured()) {
    const returnUrl = returnUrlFor(req, b.landing_url, o.access_code);
    if (!returnUrl) return bad('No pudimos preparar el pago', 500);
    try {
      const pay = await gw.createPayment({ order: o, slug: p.slug, returnUrl, notificationBase: env('API_PUBLIC_URL'), statementDescriptor: env('MP_STATEMENT_DESCRIPTOR') });
      await db.from('orders').update({ gateway_preference_id: pay.preferenceId, gateway_checkout_url: pay.redirect }).eq('id', o.id);
      return json({ order_number: o.order_number, redirect: pay.redirect });
    } catch (e) {
      console.error('No se pudo crear el pago:', e.message);
      await db.from('order_events').insert({ order_id: o.id, type: 'alert', message: 'No se pudo crear el pago en la pasarela', data: { error: e.message } });
      return bad('No pudimos conectar con el medio de pago. Intenta de nuevo en un momento.', 502);
    }
  }
  // Sin claves de pasarela (solo en local): página de pago de demostración.
  return json({ order_number: o.order_number, redirect: `/pago-demo.html?o=${o.access_code}` });
}

// Dirección de la página de gracias de la landing donde se hizo la compra.
// Solo se aceptan landings propias: las de LANDING_ORIGINS y, fuera del modo real, este computador.
function returnUrlFor(req, landingUrl, code) {
  const allowed = (env('LANDING_ORIGINS') || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  let page;
  try { page = new URL(landingUrl); } catch { page = null; }
  const local = page && !isLive() && ['localhost', '127.0.0.1'].includes(page.hostname);
  if (page && (allowed.includes(page.origin) || local)) return new URL(`gracias.html?o=${code}`, new URL('.', page)).href;
  if (allowed[0]) return `${allowed[0]}/gracias.html?o=${code}`;
  return isLive() ? null : new URL(`/gracias.html?o=${code}`, req.url).href;
}

// POST /api/webhooks/mercadopago — aviso de Mercado Pago. Solo se atiende si la firma es válida,
// y nunca se confía en su contenido: el pago se consulta directo en Mercado Pago.
export async function webhookMercadoPago(req) {
  const gw = gateways.mercadopago;
  const body = await req.json().catch(() => ({}));
  const v = gw.verifyWebhook({ url: req.url, headers: req.headers, body });
  if (!v.ok) return bad('Aviso no válido', v.status);
  if (v.type && v.type !== 'payment') return json({ ok: true, ignored: v.type });
  try {
    const pay = await gw.fetchPayment(v.paymentId);
    const o = pay.reference ? await orderByCode(pay.reference) : null;
    if (!o || o.gateway !== 'mercadopago') return json({ ok: true, ignored: 'sin-orden' });
    const action = await applyPayment(o, pay, req);
    return json({ ok: true, action });
  } catch (e) {
    // Con un error, Mercado Pago vuelve a avisar más tarde.
    console.error('Aviso de Mercado Pago sin procesar:', e.message);
    return bad('No se pudo procesar', e.status === 404 ? 200 : 500);
  }
}

async function orderByCode(code) {
  if (!code || !/^[0-9a-f]{24}$/.test(code)) return null;
  const { data } = await db.from('orders').select('*').eq('access_code', code).maybeSingle();
  return data;
}

async function latestShipment(orderId) {
  const { data } = await db.from('shipments').select('carrier, tracking_number, tracking_url, shipped_at, delivered_at').eq('order_id', orderId).order('created_at', { ascending: false }).limit(1);
  return data?.[0] || null;
}

// GET /api/order?o=… — estado de una orden (para la página de pago y la de gracias).
export async function orderStatus(req) {
  let o = await orderByCode(new URL(req.url).searchParams.get('o'));
  if (!o) return bad('Orden no encontrada', 404);
  o = await reconcile(o, req);
  const { data: product } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  return json({
    order_number: o.order_number, product_name: o.product_name, product_type: o.product_type,
    total: o.total, currency: o.currency, items: (o.items || []).map(({ nombre, tipo, precio }) => ({ nombre, tipo, precio })), gateway: o.gateway, gateway_label: GATEWAY_LABEL[o.gateway],
    payment_status: o.payment_status, name: o.name.split(' ')[0], email: o.email,
    // "Sigue tu pedido" (productos físicos): estado del despacho y seguimiento.
    ...(o.product_type === 'physical' ? { fulfillment_status: o.fulfillment_status, shipment: await latestShipment(o.id) } : {}),
    // La clave de acceso: la página de gracias arma con ella el enlace a acceso.html, en la carpeta donde esté publicada.
    access_token: o.payment_status === 'paid' && o.product_type === 'digital' ? o.download_token : null,
    access_url: o.payment_status === 'paid' && o.product_type === 'digital' ? `${product?.slug ? '/l/' + encodeURIComponent(product.slug) : ''}/acceso.html?t=${o.download_token}` : null,
    bank: o.gateway === 'transfer' && o.payment_status === 'pending'
      ? [['Banco', 'BANK_NAME'], ['Tipo de cuenta', 'BANK_ACCOUNT_TYPE'], ['Número', 'BANK_ACCOUNT_NUMBER'], ['Titular', 'BANK_HOLDER'], ['RUT', 'BANK_RUT'], ['Correo', 'BANK_EMAIL']]
          .map(([label, k]) => [label, env(k) || '(por completar)'])
      : null,
  });
}

// POST /api/demo/pay — simula el aviso (webhook) que mandaría la pasarela real.
export async function demoPay(req) {
  if (isLive()) return bad('Modo demo desactivado', 403);
  const b = await req.json().catch(() => ({}));
  const o = await orderByCode(b.o);
  if (!o) return bad('Orden no encontrada', 404);
  if (!o.is_test) {
    const { error } = await db.from('orders').update({ is_test: true, customer_id: null }).eq('id', o.id);
    if (error) return bad(error.message, 500);
  }
  if (o.payment_status === 'paid') return json({ ok: true, already: true });
  if (b.outcome === 'approved') {
    try { await markPaid(o, { gateway_payment_id: `demo-${Date.now()}`, gateway_raw: { demo: true, outcome: 'approved' } }, req); }
    catch (e) { return bad(e.message, 500); }
    return json({ ok: true });
  }
  const { error } = await db.from('orders').update({ payment_status: 'failed', gateway_raw: { demo: true, outcome: 'rejected' } }).eq('id', o.id);
  if (error) return bad(error.message, 500);
  await db.from('order_events').insert({ order_id: o.id, type: 'failed', public: true, message: 'Pago rechazado' });
  return json({ ok: true });
}

// GET /api/access?t=… — valida el acceso a un producto digital y cuenta la apertura.
export async function access(req) {
  const t = new URL(req.url).searchParams.get('t');
  if (!t || !/^[0-9a-f-]{36}$/.test(t)) return bad('Enlace inválido', 404);
  const { data: o } = await db.from('orders').select('*').eq('download_token', t).maybeSingle();
  if (!o || o.payment_status !== 'paid') return bad('Enlace inválido o pago pendiente', 404);
  await db.from('orders').update({ download_count: o.download_count + 1 }).eq('id', o.id);
  const groups = await purchasedDeliveries(o);
  return json({ product_name: o.product_name, name: o.name.split(' ')[0], items: groups.map(g => ({ nombre: g.nombre, entregables: g.entregables.map(({id,nombre,tipo,descripcion,url}) => ({id,nombre,tipo,descripcion,...(tipo === 'enlace' ? {url} : {})})) })) });
}

async function purchasedDeliveries(o) {
  const { data: p } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  const landing = await loadLanding(p?.slug);
  return (o.items || []).map(item => {
    const entries = item.tipo === 'principal' ? landing?.entrega?.principal : landing?.bonos?.find(b => b.id === item.id)?.entrega;
    return { nombre: item.nombre, entregables: Array.isArray(entries) ? entries.filter(e => e?.id && (e.tipo === 'archivo' || (e.tipo === 'enlace' && /^https?:\/\//i.test(e.url || '')))) : [] };
  });
}

export async function download(req) {
  const url = new URL(req.url), token = url.searchParams.get('t'), id = url.searchParams.get('id');
  if (!token || !/^[0-9a-f-]{36}$/.test(token) || !id) return bad('Enlace inválido', 404);
  const { data: o } = await db.from('orders').select('*').eq('download_token', token).maybeSingle();
  if (!o || o.payment_status !== 'paid') return bad('Enlace inválido o pago pendiente', 404);
  const { data: p } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  const matches = (await purchasedDeliveries(o)).flatMap(g => g.entregables).filter(e => e.id === id && e.tipo === 'archivo');
  if (matches.length !== 1 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p?.slug || '')) return bad('Archivo no encontrado', 404);
  const entry = matches[0];
  if (!/^privado\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/.test(entry.ruta || '')) return bad('Archivo no encontrado', 404);
  const extension = entry.ruta.split('.').pop();
  const name = String(entry.nombre || 'archivo').replace(/[\r\n/\\]/g, ' ').trim();
  const filename = name.toLowerCase().endsWith('.' + extension.toLowerCase()) ? name : `${name}.${extension}`;
  // Entrega desde el depósito privado de Supabase: enlace firmado que vence en un minuto.
  // Se pide de nuevo en cada descarga, así que al reembolsar la orden deja de funcionar.
  const signed = await signedDeliveryUrl(p.slug, entry.ruta, filename).catch(() => null);
  if (signed) {
    await db.from('order_events').insert({ order_id: o.id, type: 'download', data: { id } });
    return new Response(null, { status: 302, headers: { location: signed, 'cache-control': 'no-store' } });
  }
  // Respaldo solo en el computador local: un archivo que aún no se ha subido al depósito.
  if (globalThis.Deno || isLive()) return bad('Archivo no encontrado', 404);
  const { realpath, stat } = await import('node:fs/promises');
  const { join, dirname, resolve } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const base = join(dirname(fileURLToPath(import.meta.url)), '..', 'landings', p.slug, 'privado');
  let file;
  try { const root = await realpath(base); if (root !== resolve(base)) throw new Error(); file = await realpath(join(base, entry.ruta.slice(8))); if (dirname(file) !== root || !(await stat(file)).isFile()) throw new Error(); } catch { return bad('Archivo no encontrado', 404); }
  const { createReadStream } = await import('node:fs');
  const { Readable } = await import('node:stream');
  await db.from('order_events').insert({ order_id: o.id, type: 'download', data: { id } });
  return new Response(Readable.toWeb(createReadStream(file)), { headers: { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="descarga.${extension}"; filename*=UTF-8''${encodeURIComponent(filename)}`, 'cache-control': 'no-store' } });
}

// GET /api/heartbeat — lo llama el cron externo para que Supabase no pause el proyecto.
export async function heartbeat(req) {
  const source = new URL(req.url).searchParams.get('source') === 'manual' ? 'manual' : 'cron';
  const { error } = await db.from('heartbeats').insert({ source });
  return error ? bad(error.message, 500) : json({ ok: true, at: new Date().toISOString() });
}

export async function authenticateAdmin(req) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: { user } = {} } = token ? await db.auth.getUser(token) : {};
  if (!user) return { error: bad('Sesión inválida', 401) };
  const { data: admin } = await db.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
  return admin ? { user } : { error: bad('No autorizado', 403) };
}
// POST /api/admin/order — acciones del panel: { id, action: 'paid' | 'refunded' | 'resend' }.
// Requiere la sesión de un administrador (Authorization: Bearer <token de Supabase Auth>).
export async function adminOrder(req) {
  const auth = await authenticateAdmin(req);
  if (auth.error) return auth.error;
  const { user } = auth;

  const b = await req.json().catch(() => ({}));
  const { data: o } = await db.from('orders').select('*').eq('id', b.id).maybeSingle();
  if (!o) return bad('Orden no encontrada', 404);
  try {
    if (b.action === 'paid') {
      if (o.payment_status === 'paid') return bad('La orden ya está pagada');
      if (o.payment_status === 'refunded') return bad('Una orden reembolsada no se puede volver a marcar como pagada');
      await markPaid(o, { gateway_raw: { ...(o.gateway_raw || {}), confirmed_by: user.email } }, req);
    } else if (b.action === 'refunded') {
      if (o.payment_status !== 'paid') return bad('Solo se reembolsan órdenes pagadas');
      // Pago hecho en la pasarela: primero se devuelve el dinero allá. Si falla, la orden no cambia.
      const gw = gateways[o.gateway];
      const realPayment = gw && o.gateway_payment_id && !String(o.gateway_payment_id).startsWith('demo-');
      if (realPayment) {
        if (!gw.configured()) return bad('Faltan las claves de la pasarela para devolver el dinero', 503);
        // Si el dinero ya se devolvió directo en la pasarela, solo se actualiza la orden.
        const pay = await gw.fetchPayment(o.gateway_payment_id);
        if (pay.status !== 'refunded') {
          try { await gw.refund(o.gateway_payment_id, `refund-${o.access_code}`); }
          catch (e) {
            if (e.status !== 401 && e.status !== 403) throw e;
            await db.from('order_events').insert({ order_id: o.id, type: 'alert', message: 'La pasarela no permitió devolver el dinero desde el panel', data: { error: e.message } });
            return bad('Mercado Pago no permitió devolver el dinero desde aquí. Devuélvelo en tu cuenta de Mercado Pago (en el detalle del pago, "Devolver dinero") y después vuelve a presionar este botón: la orden quedará reembolsada y el acceso cortado.', 502);
          }
        }
      }
      const changed = await transition(o.id, ['paid'], { payment_status: 'refunded', refunded_at: new Date().toISOString() });
      if (changed) await db.from('order_events').insert({ order_id: o.id, type: 'refunded', message: `Reembolsada por ${user.email}${realPayment ? ' (dinero devuelto en la pasarela)' : ' (devuelve el dinero a mano)'}. Acceso cortado.` });
      return json({ ok: true, money_returned: !!realPayment });
    } else if (['ordered', 'shipped', 'delivered'].includes(b.action)) {
      // Despacho de productos físicos (dropshipping): pedido al proveedor → enviado con seguimiento → entregado.
      if (o.product_type !== 'physical') return bad('Esta orden no tiene despacho');
      if (o.payment_status !== 'paid') return bad('Primero debe estar pagada');
      if (b.action === 'ordered') {
        await db.from('orders').update({ fulfillment_status: 'preparing' }).eq('id', o.id);
        await db.from('order_events').insert({ order_id: o.id, type: 'supplier', message: `Pedido al proveedor${clean(b.nota, 200) ? ' · ' + clean(b.nota, 200) : ''}` });
      } else if (b.action === 'shipped') {
        const envio = { carrier: clean(b.carrier, 80), tracking_number: clean(b.tracking_number, 80), tracking_url: /^https?:\/\//i.test(b.tracking_url || '') ? clean(b.tracking_url, 500) : null };
        if (!envio.tracking_number) return bad('Falta el número de seguimiento');
        const { error } = await db.from('shipments').insert({ order_id: o.id, ...envio, status: 'shipped' });
        if (error) return bad(error.message, 500);
        await db.from('orders').update({ fulfillment_status: 'shipped' }).eq('id', o.id);
        await notifyShipped(o, envio, req);
      } else {
        await db.from('orders').update({ fulfillment_status: 'delivered', delivered_at: new Date().toISOString() }).eq('id', o.id);
        await db.from('shipments').update({ status: 'delivered', delivered_at: new Date().toISOString() }).eq('order_id', o.id);
      }
    } else if (b.action === 'resend') {
      if (o.payment_status !== 'paid') return bad('Solo se reenvía el correo de órdenes pagadas');
      await notify(o.id, paidEmail(o), req);
    } else return bad('Acción desconocida');
  } catch (e) { return bad(e.message, 500); }
  return json({ ok: true });
}

// ---- Modo prueba (solo en el computador local, para revisar el panel y el constructor sin la contraseña de la dueña).
// Solo existe si el servidor se inició con "npm run qa" (que crea una clave de un solo uso en .qa/token)
// y nunca en modo real. Entra con un usuario de prueba que no tiene contraseña utilizable:
// la única forma de abrir su sesión es con la clave secreta del servidor.
const QA_EMAIL = 'qa-panel@ejemplo.cl';
const qaEnabled = () => !globalThis.Deno && !isLive() && (env('QA_TOKEN') || '').length >= 32;
export async function qaSession(req) {
  if (!qaEnabled()) return bad('No encontrado', 404);
  const b = await req.json().catch(() => ({}));
  const a = Buffer.from(String(b.token || '')), e = Buffer.from(env('QA_TOKEN'));
  if (a.length !== e.length || !timingSafeEqual(a, e)) return bad('No autorizado', 403);
  const { data: list, error: e1 } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (e1) return bad(e1.message, 500);
  let user = list.users.find((u) => u.email?.toLowerCase() === QA_EMAIL);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email: QA_EMAIL, password: randomBytes(48).toString('base64url'), email_confirm: true, user_metadata: { qa: true } });
    if (error) return bad(error.message, 500);
    user = data.user;
  }
  const { error: e2 } = await db.from('admin_users').upsert({ user_id: user.id }, { onConflict: 'user_id' });
  if (e2) return bad(e2.message, 500);
  const { data: link, error: e3 } = await db.auth.admin.generateLink({ type: 'magiclink', email: QA_EMAIL });
  if (e3) return bad(e3.message, 500);
  return json({ token_hash: link.properties.hashed_token, email: QA_EMAIL });
}

export const routes = {
  'POST /api/qa/session': qaSession,
  'POST /api/admin/order': adminOrder,
  'GET /api/product': product,
  'POST /api/visit': visit,
  'POST /api/checkout': checkout,
  'GET /api/order': orderStatus,
  'POST /api/demo/pay': demoPay,
  'POST /api/webhooks/mercadopago': webhookMercadoPago,
  'GET /api/access': access,
  'GET /api/access/descargar': download,
  'GET /api/heartbeat': heartbeat,
};
