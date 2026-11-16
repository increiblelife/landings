import { iniciarBuilder } from './builder.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

const sb = createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v, c) => c === 'USD' ? 'US$' + (v / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '$' + Math.round(v).toLocaleString('es-CL');
const fdate = (d) => d ? new Date(d).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const LABEL = {
  paid: 'Pagada', pending: 'Pendiente', failed: 'Fallida', cancelled: 'Cancelada', refunded: 'Reembolsada',
  unfulfilled: 'Por enviar', preparing: 'Preparando', shipped: 'Enviada', in_transit: 'En ruta', out_for_delivery: 'En reparto',
  delivered: 'Entregada', returned: 'Devuelta', delivered_digital: 'Entregada (digital)',
  mercadopago: 'Mercado Pago', flow: 'Flow', stripe: 'Tarjeta intl.', paypal: 'PayPal', transfer: 'Transferencia', test: 'Prueba',
};
const PAUSE_DAYS = 7;

const state = { test: localStorage.getItem('panel-datos') === 'test', days: 30, status: '', productId: '', products: [], orders: [] };

// ---------------------------------------------------------------- sesión
// Modo prueba (solo local, servidor iniciado con "npm run qa"): /panel/?qa=<clave> abre la sesión del usuario de prueba.
async function entrarModoPrueba() {
  const clave = new URLSearchParams(location.search).get('qa');
  if (!clave) return;
  history.replaceState(null, '', location.pathname);
  const r = await fetch('/api/qa/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: clave }) });
  if (!r.ok) return;
  const { token_hash } = await r.json();
  await sb.auth.verifyOtp({ token_hash, type: 'magiclink' });
}

async function boot() {
  await entrarModoPrueba();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return show('login');
  const { data: admin } = await sb.from('admin_users').select('user_id').eq('user_id', session.user.id).maybeSingle();
  if (!admin) { await sb.auth.signOut(); show('login'); $('[data-login-error]').textContent = 'Este usuario no es administrador.'; return; }
  $('[data-who]').textContent = session.user.user_metadata?.qa ? 'MODO PRUEBA (Claude)' : session.user.email;
  show('app');
  if (!window.builderIniciado) { window.builderIniciado = true; iniciarBuilder(sb); }
  await loadProducts();
  refresh();
}
function show(v) { $$('[data-view]').forEach((el) => (el.hidden = el.dataset.view !== v)); }

$('[data-login]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('[data-login-error]'); err.textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
  if (error) { err.textContent = 'Correo o contraseña incorrectos.'; return; }
  boot();
});
$('[data-logout]').addEventListener('click', async () => { await sb.auth.signOut(); show('login'); });

// ---------------------------------------------------------------- filtros
const modeQuery = (table, columns = '*') => sb.from(table).select(columns).eq('is_test', state.test);
async function loadProducts() {
  const { data } = await modeQuery('products', 'id, name, slug').order('created_at');
  state.products = data || [];
  if (state.test) {
    const { data: used } = await modeQuery('orders', 'product_id, products(id, name, slug)').limit(1000);
    for (const row of used || []) if (row.products && !state.products.some(p => p.id === row.product_id)) state.products.push(row.products);
  }
  $('[data-product]').innerHTML = '<option value="">Todas las landings</option>' + state.products.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
}
function renderMode() {
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mode === 'test') === state.test)));
  $('[data-test-banner]').hidden = !state.test;
}
renderMode();
$$('[data-mode]').forEach(b => b.addEventListener('click', async () => {
  ++refreshVersion;
  state.test = b.dataset.mode === 'test';
  localStorage.setItem('panel-datos', state.test ? 'test' : 'real');
  state.productId = ''; state.orders = []; renderMode(); renderOrders();
  await loadProducts(); await refresh();
}));
$('[data-product]').addEventListener('change', (e) => { state.productId = e.target.value; refresh(); });
$$('[data-days]').forEach((b) => b.addEventListener('click', () => {
  state.days = Number(b.dataset.days); $$('[data-days]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); refresh();
}));
$$('[data-st]').forEach((b) => b.addEventListener('click', () => {
  state.status = b.dataset.st; $$('[data-st]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderOrders();
}));
const since = () => {
  if (!state.days) return null;
  const d = new Date(); if (state.days === 1) d.setHours(0, 0, 0, 0); else d.setDate(d.getDate() - state.days); return d.toISOString();
};
const scoped = (q) => { if (state.productId) q = q.eq('product_id', state.productId); const s = since(); if (s) q = q.gte('created_at', s); return q; };
let refreshVersion = 0;
async function loadVisits() {
  const rows = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await scoped(modeQuery('visits', 'session_id, event').order('id')).range(offset, offset + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

// Trae todas las órdenes del periodo, de a 1.000 (Supabase entrega como máximo 1.000 por consulta).
// Así los totales de arriba cuentan todas las ventas y no solo las últimas 1.000.
async function loadOrders() {
  const rows = [];
  for (let offset = 0; offset < 50000; offset += 1000) {
    const { data, error } = await scoped(modeQuery('orders').order('created_at', { ascending: false }).order('id')).range(offset, offset + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

// ---------------------------------------------------------------- datos
const MAX_FILAS = 500;
async function refresh() {
  const version = ++refreshVersion;
  const [orders, visits] = await Promise.all([loadOrders(), loadVisits()]);
  if (version !== refreshVersion) return;
  state.orders = orders || [];
  renderKpis(state.orders, visits || []);
  renderFunnel(state.orders, visits || []);
  renderCampaigns(state.orders);
  renderOrders();
  renderKeepAlive();
}

function sums(list) {
  const by = {}; for (const o of list) by[o.currency] = (by[o.currency] || 0) + o.total; return by;
}
function renderKpis(orders, visits) {
  const paid = orders.filter((o) => o.payment_status === 'paid');
  const rev = sums(paid);
  const cur = Object.keys(rev).sort((a, b) => (a === 'CLP' ? -1 : 1));
  $('[data-k=revenue]').textContent = cur.length ? money(rev[cur[0]], cur[0]) : '$0';
  $('[data-k=revenue2]').textContent = cur.slice(1).map((c) => '+ ' + money(rev[c], c)).join(' ') || 'en el periodo';
  $('[data-k=orders]').textContent = paid.length;
  const clp = paid.filter((o) => o.currency === 'CLP');
  $('[data-k=ticket]').textContent = clp.length ? 'Ticket medio ' + money(sums(clp).CLP / clp.length, 'CLP') : 'sin ventas aún';
  const sessions = new Set(visits.filter((v) => v.event === 'view').map((v) => v.session_id)).size;
  $('[data-k=conv]').textContent = sessions ? ((paid.length / sessions) * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + '%' : '—';
  $('[data-k=sessions]').textContent = `${sessions} visitas únicas`;
  const pend = orders.filter((o) => o.payment_status === 'pending');
  $('[data-k=pending]').textContent = pend.length;
  $('[data-k=pending2]').textContent = pend.filter((o) => o.gateway === 'transfer').length + ' por transferencia';
}

function renderFunnel(orders, visits) {
  const uniq = (ev) => new Set(visits.filter((v) => v.event === ev).map((v) => v.session_id)).size;
  const steps = [
    ['Visitas', uniq('view')], ['Leyó la mitad', uniq('scroll_50')], ['Abrió el checkout', uniq('checkout_start')],
    ['Envió sus datos', uniq('checkout_submit')], ['Pagó', orders.filter((o) => o.payment_status === 'paid').length],
  ];
  const top = steps[0][1] || 1;
  $('[data-funnel]').innerHTML = steps.map(([name, n]) =>
    `<li><span>${name}</span><span class="track"><i style="width:${Math.min(100, (n / top) * 100)}%"></i></span><span class="num">${n}<small>${Math.round((n / top) * 100)}%</small></span></li>`).join('');
}

function renderCampaigns(orders) {
  const rows = {};
  for (const o of orders) {
    const k = [o.utm_source || 'directo', o.utm_campaign || '—', o.utm_content || '—'].join('|');
    rows[k] ||= { attempts: 0, paid: 0, rev: {} };
    rows[k].attempts++;
    if (o.payment_status === 'paid') { rows[k].paid++; rows[k].rev[o.currency] = (rows[k].rev[o.currency] || 0) + o.total; }
  }
  const list = Object.entries(rows).sort((a, b) => b[1].paid - a[1].paid);
  $('[data-campaigns]').innerHTML = list.length ? list.map(([k, r]) => {
    const [s, c, a] = k.split('|');
    return `<tr><td>${esc(s)}</td><td>${esc(c)}</td><td>${esc(a)}</td><td class="n">${r.paid}</td><td class="n">${r.attempts}</td><td class="n">${Object.entries(r.rev).map(([cu, v]) => money(v, cu)).join(' + ') || '—'}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="empty">Sin órdenes en el periodo.</td></tr>';
}

function renderOrders() {
  const list = state.orders.filter((o) => !state.status || o.payment_status === state.status);
  $('[data-orders-empty]').hidden = list.length > 0;
  const resto = list.length > MAX_FILAS ? `<tr><td colspan="10" class="empty">Se muestran las ${MAX_FILAS} órdenes más recientes de ${list.length.toLocaleString('es-CL')}. Los totales de arriba cuentan todas. Acorta el periodo para ver las demás.</td></tr>` : '';
  $('[data-orders]').innerHTML = list.slice(0, MAX_FILAS).map((o) => `
    <tr>
      <td>${o.order_number}${(o.items || []).filter(i => i.tipo === 'adicional').length ? ` +${(o.items || []).filter(i => i.tipo === 'adicional').length}` : ''}</td>
      <td>${fdate(o.created_at)}</td>
      <td>${esc(o.name)}<small>${esc(o.email)}</small></td>
      <td>${esc(o.country)}</td>
      <td class="n">${money(o.total, o.currency)}</td>
      <td>${LABEL[o.gateway] || esc(o.gateway)}</td>
      <td><span class="pill ${o.payment_status}">${LABEL[o.payment_status]}</span></td>
      <td><span class="pill ${o.fulfillment_status}">${LABEL[o.fulfillment_status]}</span></td>
      <td>${esc(o.utm_source || 'directo')}<small>${esc([o.utm_campaign, o.utm_content].filter(Boolean).join(' · '))}</small></td>
      <td><button class="rowbtn" type="button" data-open="${o.id}">Ver</button></td>
    </tr>`).join('') + resto;
}

// ---------------------------------------------------------------- detalle de orden
const dlg = $('[data-detail]');
$('[data-orders]').addEventListener('click', (e) => { const id = e.target.closest('[data-open]')?.dataset.open; if (id) openOrder(id); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

async function openOrder(id) {
  const o = state.orders.find((x) => x.id === id);
  const { data: events } = await sb.from('order_events').select('type, message, created_at').eq('order_id', id).order('created_at');
  const rows = [
    ['Orden', `n.º ${o.order_number}`], ['Producto', o.product_name], ...(o.items || []).map(i => [i.tipo === 'adicional' ? 'Adicional' : i.tipo === 'incluido' ? 'Incluido' : i.tipo === 'envio' ? 'Despacho' : 'Artículo', `${i.nombre} · ${i.tipo === 'incluido' ? 'Gratis' : money(i.precio, o.currency)}`]), ['Total', money(o.total, o.currency)],
    ['Pago', `${LABEL[o.payment_status]} · ${LABEL[o.gateway] || o.gateway}${o.gateway_payment_id ? ' · ' + o.gateway_payment_id : ''}`],
    ['Cliente', o.name], ['Correo', o.email], ['Teléfono', o.phone || '—'], ['RUT', o.tax_id || '—'], ['País', o.country],
    ...(o.product_type === 'physical' ? [['Dirección', [o.ship_address1, o.ship_address2, o.ship_city, o.ship_region, o.ship_postal_code].filter(Boolean).join(', ')], ['Notas', o.ship_notes || '—']] : [['Accesos a la guía', o.download_count]]),
    ['Origen', [o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content].filter(Boolean).join(' · ') || 'directo'],
    ['Clic de anuncio', o.fbclid ? 'Meta' : o.gclid ? 'Google' : o.ttclid ? 'TikTok' : '—'],
    ['Creada', fdate(o.created_at)], ['Pagada', fdate(o.paid_at)],
  ];
  // Pago hecho en Mercado Pago: el reembolso devuelve el dinero allá. En los demás casos solo cambia el estado.
  const viaPasarela = o.gateway === 'mercadopago' && o.gateway_payment_id && !String(o.gateway_payment_id).startsWith('demo-');
  const fisicoPagado = o.product_type === 'physical' && o.payment_status === 'paid';
  $('[data-detail-body]').innerHTML = `
    <h2>Orden n.º ${o.order_number}</h2>
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <h2>Historial</h2>
    <ol class="timeline">${(events || []).map((ev) => `<li>${fdate(ev.created_at)} · ${esc(LABEL[ev.message] || ev.message || ev.type)}</li>`).join('')}</ol>
    <div class="actions">
      ${['pending', 'failed'].includes(o.payment_status) ? '<button class="btn btn--small" data-act="paid">Marcar como pagada y enviar acceso</button>' : ''}
      ${o.payment_status === 'paid' ? `<button class="btn btn--small" data-act="resend">Reenviar correo ${o.product_type === 'digital' ? 'de acceso' : 'de confirmación'}</button>` : ''}
      ${o.payment_status === 'paid' ? `<button class="rowbtn" data-act="refunded">${viaPasarela ? 'Reembolsar ' + money(o.total, o.currency) : 'Marcar como reembolsada'}</button>` : ''}
      ${fisicoPagado && o.fulfillment_status === 'unfulfilled' ? '<button class="btn btn--small" data-act="ordered">Ya lo pedí al proveedor</button>' : ''}
      ${fisicoPagado && ['unfulfilled', 'preparing'].includes(o.fulfillment_status) ? '<button class="btn btn--small" data-act="shipped">Agregar número de seguimiento</button>' : ''}
      ${fisicoPagado && ['shipped', 'in_transit', 'out_for_delivery'].includes(o.fulfillment_status) ? '<button class="btn btn--small" data-act="delivered">Marcar como entregado</button>' : ''}
      <button class="rowbtn" data-act="close">Cerrar</button>
    </div>
    <p class="error" data-act-msg role="status"></p>`;
  $$('[data-act]', dlg).forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.act === 'close') return dlg.close();
    if (b.dataset.act === 'refunded' && !confirm(viaPasarela
      ? `¿Devolver ${money(o.total, o.currency)} al comprador por Mercado Pago?\n\nEl dinero se devuelve ahora y la persona pierde el acceso. No se puede deshacer.`
      : '¿Marcar esta orden como reembolsada?\n\nLa persona pierde el acceso. El dinero lo devuelves tú a mano (por ejemplo, con una transferencia).')) return;
    // Despacho: al agregar el seguimiento, el cliente recibe un correo con el número.
    const extra = {};
    if (b.dataset.act === 'ordered') extra.nota = prompt('Número o nota del pedido al proveedor (opcional):') || '';
    if (b.dataset.act === 'shipped') {
      extra.tracking_number = (prompt('Número de seguimiento:') || '').trim();
      if (!extra.tracking_number) return;
      extra.carrier = (prompt('Empresa de transporte (por ejemplo: Correos de Chile, Starken, Blue Express, Chilexpress):') || '').trim();
      extra.tracking_url = (prompt('Enlace de seguimiento, si tienes (opcional):') || '').trim();
      if (!confirm(`Se enviará un correo a ${o.email} con el seguimiento ${extra.tracking_number}. ¿Continuar?`)) return;
    }
    b.disabled = true;
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch('/api/admin/order', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ id: o.id, action: b.dataset.act, ...extra }) });
    const out = await r.json().catch(() => ({}));
    b.disabled = false;
    if (!r.ok) { $('[data-act-msg]', dlg).textContent = out.error || 'No se pudo completar la acción.'; return; }
    await refresh();
    openOrder(o.id);
  }));
  dlg.showModal();
}

// ---------------------------------------------------------------- CSV
$('[data-csv]').addEventListener('click', () => {
  const cols = ['order_number', 'created_at', 'paid_at', 'payment_status', 'fulfillment_status', 'product_name', 'total', 'currency', 'gateway', 'name', 'email', 'phone', 'tax_id', 'country',
    'ship_address1', 'ship_address2', 'ship_city', 'ship_region', 'ship_postal_code', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid', 'gclid'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...state.orders.map((o) => cols.map((c) => q(o[c])).join(','))].join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })), download: `ordenes-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
});

// ---------------------------------------------------------------- Supabase activa (evitar la pausa)
async function lastActivity() {
  const latest = async (t) => (await (t === 'heartbeats' ? sb.from(t).select('created_at') : modeQuery(t, 'created_at')).order('created_at', { ascending: false }).limit(1)).data?.[0]?.created_at;
  const dates = (await Promise.all(['heartbeats', 'orders', 'visits'].map(latest))).filter(Boolean).map((d) => new Date(d));
  return dates.length ? new Date(Math.max(...dates)) : null;
}
async function renderKeepAlive() {
  const last = await lastActivity();
  const box = $('.keep');
  if (!last) { $('[data-keep-days]').textContent = '—'; $('[data-keep-text]').textContent = 'Sin actividad registrada.'; return; }
  const elapsed = (Date.now() - last) / 864e5, left = Math.max(0, PAUSE_DAYS - elapsed);
  const d = Math.floor(left), h = Math.floor((left - d) * 24);
  $('[data-keep-days]').textContent = d >= 1 ? `${d} ${d === 1 ? 'día' : 'días'} ${h} h` : `${h} horas`;
  $('[data-keep-text]').textContent = `para la pausa automática · último movimiento ${fdate(last)}`;
  $('[data-keep-bar]').style.width = (left / PAUSE_DAYS) * 100 + '%';
  box.dataset.level = left > 3 ? 'ok' : left > 1 ? 'warn' : 'bad';
}
$('[data-keep]').addEventListener('click', async (e) => {
  e.target.disabled = true;
  const { error } = await sb.from('heartbeats').insert({ source: 'manual' });
  e.target.disabled = false;
  if (error) return alert(error.message);
  renderKeepAlive();
});

boot();
