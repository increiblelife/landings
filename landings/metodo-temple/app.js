// Método Temple — comportamiento de la landing.
const SLUG = "metodo-temple";
const api = path => (['localhost', '127.0.0.1'].includes(location.hostname) ? '' : "https://api.lamanodominante.com") + path; // en este computador se usa la API local
const STORE_PREFIX = SLUG === 'metodo-temple' ? 'temple' : SLUG.replaceAll('-', '_');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------------------------------------------------------------- origen de la visita (UTM, fbclid, gclid…)
const ATTR = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ttclid'];
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const params = new URLSearchParams(location.search);
if (params.has('prueba')) sessionStorage.setItem(`${STORE_PREFIX}_test`, params.get('prueba') === '1' ? '1' : '0');
const test = sessionStorage.getItem(`${STORE_PREFIX}_test`) === '1';
const fresh = Object.fromEntries(ATTR.map((k) => [k, params.get(k)]).filter(([, v]) => v));
// Se guarda el último anuncio por el que llegó (last-click), por 30 días.
if (Object.keys(fresh).length) store.set(`${STORE_PREFIX}_attr`, { ...fresh, at: Date.now() });
const saved = store.get(`${STORE_PREFIX}_attr`);
const attribution = saved && Date.now() - saved.at < 30 * 864e5 ? saved : {};
let sessionId = sessionStorage.getItem(`${STORE_PREFIX}_sid`);
if (!sessionId) { sessionId = crypto.randomUUID?.() || String(Math.random()).slice(2); try { sessionStorage.setItem(`${STORE_PREFIX}_sid`, sessionId); } catch {} }
const device = matchMedia('(max-width: 640px)').matches ? 'mobile' : matchMedia('(max-width: 1024px)').matches ? 'tablet' : 'desktop';
const sent = new Set();
function track(event) {
  if (sent.has(event)) return; sent.add(event);
  const body = JSON.stringify({ slug: SLUG, session_id: sessionId, event, test, attribution, referrer: document.referrer || null, path: location.pathname, device });
  if (navigator.sendBeacon) navigator.sendBeacon(api('/api/visit'), new Blob([body], { type: 'application/json' }));
  else fetch(api('/api/visit'), { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
}
track('view');
const offer=document.querySelector('#oferta-t')?.closest('section'); if(offer){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){window.pixelEvent?.('view');observer.disconnect()}},{threshold:0.2});observer.observe(offer)}
addEventListener('scroll', () => { if (scrollY > (document.body.scrollHeight - innerHeight) / 2) track('scroll_50'); }, { passive: true });

// ---------------------------------------------------------------- moneda según país
const PRICES = {"CLP":{"price":24990,"compare":34990,"bonuses":[]},"USD":{"price":2700,"compare":3700,"bonuses":[]}};
const TEXTOS = {"ahorras":"Ahorras","bonoSingular":"+ Bono incluido:","bonoPlural":"+ Bonos incluidos:","valor":"valor","pagoCLP":"Pago seguro con Mercado Pago","pagoUSD":"Pago seguro con tarjeta internacional o transferencia","monedaCLP":"¿Estás fuera de Chile? Ver precio en dólares","monedaUSD":"¿Estás en Chile? Ver precio en pesos","gratis":"Gratis","agregalo":"Agrégalo por","incluido":"Incluido","total":"Total","pais":"País","nombre":"Nombre y apellido","correo":"Correo","telefono":"Teléfono","rut":"RUT","opcional":"(opcional)","cerrar":"Cerrar","conectorLegal":"y la","garantiaLegal":"Garantía de {dias} días según sus","errorNombre":"Escribe tu nombre.","errorCorreo":"Revisa tu correo: ahí te llega el acceso.","errorPago":"Elige un medio de pago.","cargando":"Preparando tu pago…","errorCarga":"No pudimos cargar los medios de pago. Revisa tu conexión.","errorOrden":"No pudimos crear tu orden","agregar":"Agregar","por":"por","soloChile":true,"botonPago":"Ir a pagar"};
const money = (v, cur) => cur === 'CLP' ? '$' + v.toLocaleString('es-CL') : 'US$' + (v / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const guessCountry = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  return tz.startsWith('America/Santiago') || tz === 'America/Punta_Arenas' || tz === 'Pacific/Easter' ? 'CL' : 'OTRO';
};
// Si la landing solo vende en Chile, no se ofrece otro país ni precio en dólares.
const SOLO_CL = TEXTOS.soloChile === true;
let country = SOLO_CL ? 'CL' : (store.get(`${STORE_PREFIX}_country`) || guessCountry());
const currency = () => (country === 'CL' ? 'CLP' : 'USD');

function renderPrices() {
  const cur = currency(), p = PRICES[cur];
  const bonusTotal = p.bonuses.reduce((a, b) => a + b, 0);
  $$('[data-price]').forEach((el) => (el.textContent = money(p.price, cur)));
  // Sin precio anterior (o si no es mayor que el precio) no se muestra tachado ni "Ahorras".
  const hayOferta = p.compare > p.price, referencia = hayOferta ? p.compare : p.price;
  const mostrar = (el, si) => { if (el) el.style.display = si ? '' : 'none'; };
  $$('[data-compare],[data-compare-text]').forEach((el) => { el.textContent = money(referencia, cur); mostrar(el, hayOferta); });
  mostrar($('[data-compare-text]')?.closest('.price-note'), hayOferta);
  $('[data-save]').textContent = TEXTOS.ahorras + ' ' + money(p.compare - p.price, cur); mostrar($('[data-save]'), hayOferta);
  if ($('[data-bonus-total]')) $('[data-bonus-total]').textContent = money(bonusTotal, cur);
  $('[data-pay-text]').textContent = cur === 'CLP' ? TEXTOS.pagoCLP : TEXTOS.pagoUSD;
  $('[data-currency-switch]').textContent = cur === 'CLP' ? TEXTOS.monedaCLP : TEXTOS.monedaUSD;
  // oferta: valor de cada pieza y valor total
  $$('[data-val=guia]').forEach(el => el.textContent = money(referencia, cur));
  $$('[data-bonus-id]').forEach(el => el.textContent = money(Number(el.dataset[cur.toLowerCase()]), cur));
  const totalEl = $('[data-total-value]');
  if (totalEl) { totalEl.textContent = money(referencia + bonusTotal, cur); mostrar(totalEl.closest('p'), referencia + bonusTotal > p.price); }
}
$('[data-currency-switch]').addEventListener('click', () => { country = country === 'CL' ? 'OTRO' : 'CL'; store.set(`${STORE_PREFIX}_country`, country); renderPrices(); });

// ---------------------------------------------------------------- bloque propio del producto (si existe)
if ("./bloques/escala.js") import(new URL("./bloques/escala.js", import.meta.url)).then((m) => m.init?.()).catch((e) => console.error('Bloque propio:', e));

renderPrices();

// ---------------------------------------------------------------- videos de la guía: solo corren cuando se ven
const still = matchMedia('(prefers-reduced-motion: reduce)');
const vio = new IntersectionObserver((entries) => entries.forEach((e) => {
  const v = e.target;
  if (e.isIntersecting && !still.matches) { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
}), { threshold: 0.25 });
$$('video[data-autoplay]').forEach((v) => vio.observe(v));

// ---------------------------------------------------------------- barra fija
const sticky = $('[data-sticky]');
const heroBuy = $('#comprar');
if (sticky && heroBuy) {
  const footer = document.querySelector('.foot');
  const closeBuy = document.querySelector('.close [data-buy]');
  const visible = new Set();
  let passedHero = false;
  const update = () => {
    const show = passedHero && visible.size === 0;
    sticky.classList.toggle('show', show);
    sticky.setAttribute('aria-hidden', String(!show));
    $('button', sticky).tabIndex = show ? 0 : -1;
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === heroBuy) passedHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      if (entry.isIntersecting) visible.add(entry.target); else visible.delete(entry.target);
    }
    update();
  });
  [heroBuy, closeBuy, footer].filter(Boolean).forEach(el => observer.observe(el));
  const resize = () => document.documentElement.style.setProperty('--sticky-height', sticky.offsetHeight + 'px');
  new ResizeObserver(resize).observe(sticky);
  resize();
}

// ---------------------------------------------------------------- entradas al hacer scroll
const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.rise').forEach((el) => io.observe(el));

// ---------------------------------------------------------------- checkout
const dlg = $('[data-checkout]');
const form = $('[data-co-form]');
const COUNTRIES = [['CL', 'Chile'], ['AR', 'Argentina'], ['BO', 'Bolivia'], ['BR', 'Brasil'], ['CO', 'Colombia'], ['CR', 'Costa Rica'], ['EC', 'Ecuador'], ['SV', 'El Salvador'],
  ['ES', 'España'], ['US', 'Estados Unidos'], ['GT', 'Guatemala'], ['HN', 'Honduras'], ['MX', 'México'], ['NI', 'Nicaragua'], ['PA', 'Panamá'], ['PY', 'Paraguay'],
  ['PE', 'Perú'], ['PR', 'Puerto Rico'], ['DO', 'República Dominicana'], ['UY', 'Uruguay'], ['VE', 'Venezuela'], ['XX', 'Otro país']];
const sel = $('[data-co-country]');
sel.innerHTML = (SOLO_CL ? [['CL', 'Chile']] : COUNTRIES).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
if (SOLO_CL) { sel.closest('.field').style.display = 'none'; const cambio = $('[data-currency-switch]'); if (cambio) cambio.style.display = 'none'; }

let checkoutProduct;
const escapeText = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function updateCheckoutTotal() {
  if (!checkoutProduct) return;
  const selected = [...form.querySelectorAll('[name=extra]:checked')].map(el => el.value);
  const shipping = checkoutProduct.type === 'physical' ? (checkoutProduct.shipping || 0) : 0;
  const shipEl = $('[data-co-shipping]'); if (shipEl) shipEl.textContent = shipping ? money(shipping, checkoutProduct.currency) : (TEXTOS.envioGratis || 'Gratis');
  const total = checkoutProduct.price + shipping + checkoutProduct.bonuses.filter(b => selected.includes(b.id)).reduce((n, b) => n + b.price, 0);
  $('[data-co-total]').textContent = money(total, checkoutProduct.currency);
  $('[data-co-submit]').textContent = TEXTOS.botonPago + ' ' + money(total, checkoutProduct.currency);
}
form.addEventListener('change', updateCheckoutTotal);
async function loadCheckout() {
  const code = sel.value;
  country = code === 'CL' ? 'CL' : 'OTRO'; store.set(`${STORE_PREFIX}_country`, country); renderPrices();
  $('[data-co-rut]').hidden = code !== 'CL';
  const box = $('[data-co-gateways]');
  box.querySelectorAll('label').forEach((l) => l.remove());
  try {
    const r = await fetch(api(`/api/product?slug=${SLUG}&country=${code === 'XX' ? 'US' : code}`));
    const p = await r.json();
    checkoutProduct = p;
    const extras = $('[data-co-extras]');
    const selected = [...extras.querySelectorAll('input:checked')].map(el => el.value);
    extras.innerHTML = p.bonuses.filter(b => b.tipo === 'adicional').map(b => `<label class="co-extra"><input type="checkbox" name="extra" value="${escapeText(b.id)}" ${selected.includes(b.id) ? 'checked' : ''}> ${b.imagen ? `<img src="${escapeText(b.imagen)}" alt="">` : ''}<span>${escapeText(TEXTOS.agregar)} ${escapeText(b.nombre)} ${escapeText(TEXTOS.por)} ${money(b.price, p.currency)}<small>${escapeText(b.descripcion)}</small></span></label>`).join('');
    const total = money(p.price, p.currency);
    $('[data-co-price]').textContent = total; $('[data-co-total]').textContent = total;
    $('[data-co-submit]').textContent = `${TEXTOS.botonPago} ${total}`;
    updateCheckoutTotal();
    p.gateways.forEach((g, i) => box.insertAdjacentHTML('beforeend',
      `<label class="gw"><input type="radio" name="gateway" value="${g.id}" ${i === 0 ? 'checked' : ''}> ${g.label}</label>`));
  } catch { $('[data-co-error]').textContent = TEXTOS.errorCarga; }
}
sel.addEventListener('change', loadCheckout);

function openCheckout(e) {
  e?.preventDefault();
  sel.value = country === 'CL' ? 'CL' : (sel.value !== 'CL' ? sel.value : 'XX');
  loadCheckout();
  dlg.showModal();
  track('checkout_start');
  window.pixelEvent?.('checkout');
  setTimeout(() => $('#co-name').focus(), 50);
}
$$('[data-buy]').forEach((b) => b.addEventListener('click', openCheckout));
$('[data-co-close]').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('[data-co-error]'), btn = $('[data-co-submit]');
  const fd = new FormData(form);
  const data = Object.fromEntries(fd);
  data.accepts_marketing = fd.has('accepts_marketing');
  data.adicionales = fd.getAll('extra');
  if (data.country === 'XX') data.country = 'ZZ';
  if (!data.name?.trim()) return (err.textContent = TEXTOS.errorNombre, $('#co-name').focus());
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email || '')) return (err.textContent = TEXTOS.errorCorreo, $('#co-email').focus());
  // Productos fisicos: la direccion de envio es obligatoria.
  for (const campo of form.querySelectorAll('[data-co-ship] [required]')) if (!campo.value.trim()) return (err.textContent = TEXTOS.errorDireccion || 'Completa la dirección de envío.', campo.focus());
  if (!data.gateway) return (err.textContent = TEXTOS.errorPago);
  err.textContent = ''; btn.disabled = true; const label = btn.textContent; btn.textContent = TEXTOS.cargando;
  track('checkout_submit');
  try {
    const r = await fetch(api('/api/checkout'), { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...data, test, slug: SLUG, session_id: sessionId, attribution, referrer: document.referrer || null, landing_url: location.href }) });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || TEXTOS.errorOrden);
    location.href = /^https?:\/\//i.test(out.redirect) ? out.redirect : new URL(out.redirect.replace(/^\//, ''), new URL('.', location.href)).href;
  } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = label; }
});
