// API del sistema central. Cada manejador recibe un Request estándar y devuelve un Response,
// así el mismo código corre en el servidor local (Node) y después en Supabase Edge Functions (Deno).
import { createClient } from '@supabase/supabase-js';
import { templates, sendEmail, loadLanding } from './email.mjs';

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
const paidEmail = (o) => (o.product_type === 'digital' ? 'access' : 'confirmation');

// Marca una orden como pagada (pasarela, demo o panel) y envía el correo.
async function markPaid(o, patch, req) {
  const { error } = await db.from('orders').update({
    payment_status: 'paid',
    ...(o.product_type === 'digital' ? { fulfillment_status: 'delivered_digital', delivered_at: new Date().toISOString() } : {}),
    ...patch,
  }).eq('id', o.id).neq('payment_status', 'paid');
  if (error) throw new Error(error.message);
  await notify(o.id, paidEmail(o), req);
}

async function getProduct(slug) {
  const { data } = await db.from('products').select('*').eq('slug', slug).eq('status', 'active').maybeSingle();
  return data;
}
const currencyFor = (country) => (country === 'CL' ? 'CLP' : 'USD');
const gatewaysFor = (p, country) => (country === 'CL' ? p.gateways_cl : p.gateways_intl);

// GET /api/product?slug=… — precio y pasarelas según el país, para el checkout.
export async function product(req) {
  const url = new URL(req.url);
  const p = await getProduct(url.searchParams.get('slug'));
  if (!p) return bad('Producto no encontrado', 404);
  const country = (url.searchParams.get('country') || 'CL').toUpperCase();
  const cur = currencyFor(country);
  return json({
    slug: p.slug, name: p.name, type: p.type, currency: cur,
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
    for (const k of ['ship_address1', 'ship_city', 'ship_region']) if (!clean(b[k])) return bad('Completa la dirección de envío');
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

  const order = {
    is_test: isTest, product_id: p.id, customer_id: customerId, product_name: p.name, product_type: p.type,
    quantity: 1, currency: cur, subtotal: total, total, items, gateway: b.gateway,
    email, name, phone: custData.phone, country, tax_id: custData.tax_id, ...ship,
    referrer: clean(b.referrer, 500), landing_url: clean(b.landing_url, 500), session_id: clean(b.session_id, 64),
    user_agent: clean(req.headers.get('user-agent'), 300),
    fulfillment_status: 'unfulfilled',
  };
  for (const k of ATTR) order[k] = clean(b.attribution?.[k], 300);

  const { data: o, error } = await db.from('orders').insert(order).select('id, order_number, access_code').single();
  if (error) return bad('No pudimos crear tu orden', 500);
  await db.from('order_events').insert({ order_id: o.id, type: 'created', public: true, message: 'Orden recibida', data: { gateway: b.gateway } });
  if (b.gateway === 'transfer') await notify(o.id, 'transfer', req);

  // Aquí irá la pasarela real (Mercado Pago: crear "preferencia" y devolver su init_point).
  // Mientras tanto, todas las pasarelas van a la página de pago de demostración.
  const redirect = b.gateway === 'transfer'
    ? `/gracias.html?o=${o.access_code}`
    : `/pago-demo.html?o=${o.access_code}`;
  return json({ order_number: o.order_number, redirect });
}

async function orderByCode(code) {
  if (!code || !/^[0-9a-f]{24}$/.test(code)) return null;
  const { data } = await db.from('orders').select('*').eq('access_code', code).maybeSingle();
  return data;
}

// GET /api/order?o=… — estado de una orden (para la página de pago y la de gracias).
export async function orderStatus(req) {
  const o = await orderByCode(new URL(req.url).searchParams.get('o'));
  if (!o) return bad('Orden no encontrada', 404);
  const { data: product } = await db.from('products').select('slug').eq('id', o.product_id).maybeSingle();
  return json({
    order_number: o.order_number, product_name: o.product_name, product_type: o.product_type,
    total: o.total, currency: o.currency, items: (o.items || []).map(({ nombre, tipo, precio }) => ({ nombre, tipo, precio })), gateway: o.gateway, gateway_label: GATEWAY_LABEL[o.gateway],
    payment_status: o.payment_status, name: o.name.split(' ')[0], email: o.email,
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
  if (matches.length !== 1 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p?.slug || '') || globalThis.Deno) return bad('Archivo no encontrado', 404);
  const entry = matches[0];
  if (!/^privado\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/.test(entry.ruta || '')) return bad('Archivo no encontrado', 404);
  const { realpath, stat } = await import('node:fs/promises');
  const { join, dirname, resolve } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const base = join(dirname(fileURLToPath(import.meta.url)), '..', 'landings', p.slug, 'privado');
  let file;
  try { const root = await realpath(base); if (root !== resolve(base)) throw new Error(); file = await realpath(join(base, entry.ruta.slice(8))); if (dirname(file) !== root || !(await stat(file)).isFile()) throw new Error(); } catch { return bad('Archivo no encontrado', 404); }
  const { createReadStream } = await import('node:fs');
  const { Readable } = await import('node:stream');
  const extension = entry.ruta.split('.').pop();
  const name = String(entry.nombre || 'archivo').replace(/[\r\n/\\]/g, ' ').trim();
  const filename = name.toLowerCase().endsWith('.' + extension.toLowerCase()) ? name : `${name}.${extension}`;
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
      await markPaid(o, { gateway_raw: { ...(o.gateway_raw || {}), confirmed_by: user.email } }, req);
    } else if (b.action === 'refunded') {
      await db.from('orders').update({ payment_status: 'refunded' }).eq('id', o.id);
      await db.from('order_events').insert({ order_id: o.id, type: 'refunded', message: `Reembolsada por ${user.email}` });
    } else if (b.action === 'resend') {
      if (o.payment_status !== 'paid') return bad('Solo se reenvía el correo de órdenes pagadas');
      await notify(o.id, paidEmail(o), req);
    } else return bad('Acción desconocida');
  } catch (e) { return bad(e.message, 500); }
  return json({ ok: true });
}

export const routes = {
  'POST /api/admin/order': adminOrder,
  'GET /api/product': product,
  'POST /api/visit': visit,
  'POST /api/checkout': checkout,
  'GET /api/order': orderStatus,
  'POST /api/demo/pay': demoPay,
  'GET /api/access': access,
  'GET /api/access/descargar': download,
  'GET /api/heartbeat': heartbeat,
};
