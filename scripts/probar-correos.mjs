// Prueba los correos: una compra con pago aprobado y una con transferencia.
// Uso (con el servidor corriendo): node --env-file=.env.local scripts/probar-correos.mjs
const base = process.env.SITE_URL || 'http://localhost:4321';
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(async (r) => ({ ok: r.ok, ...(await r.json()) }));
const buyer = { slug: 'metodo-temple', country: 'CL', name: 'Cliente Prueba', email: 'prueba@ejemplo.cl', session_id: 'test-correos', attribution: { utm_source: 'prueba' } };

const a = await post('/api/checkout', { ...buyer, gateway: 'mercadopago' });
const code = new URL(a.redirect, base).searchParams.get('o');
const pay = await post('/api/demo/pay', { o: code, outcome: 'approved' });
console.log('Compra aprobada → orden', a.order_number, pay.ok ? 'pagada' : pay.error);

const t = await post('/api/checkout', { ...buyer, gateway: 'transfer' });
console.log('Transferencia     → orden', t.order_number, t.ok ? 'creada' : t.error);
