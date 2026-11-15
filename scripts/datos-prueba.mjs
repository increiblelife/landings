// Uso: node --env-file=.env.local scripts/datos-prueba.mjs cargar|borrar [--si]
import { createClient } from '@supabase/supabase-js';

const command = process.argv[2];
if (!['cargar', 'borrar'].includes(command)) throw new Error('Usa cargar o borrar');
if (command === 'borrar' && !process.argv.includes('--si')) throw new Error('Para borrar datos de prueba agrega --si');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
async function run(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}
async function batches(table, rows) {
  for (let i = 0; i < rows.length; i += 400) await run(db.from(table).insert(rows.slice(i, i + 400)));
}

if (command === 'borrar') {
  // Los eventos y envíos se eliminan por cascada junto a sus órdenes.
  for (const table of ['visits', 'orders', 'customers', 'products']) {
    await run(db.from(table).delete().eq('is_test', true));
  }
  console.log('Datos de prueba eliminados.');
} else {
  const slugs = ['demo-huerta-balcon', 'demo-lampara-sal', 'demo-pan-masa-madre'];
  const existing = await run(db.from('products').select('slug').in('slug', slugs));
  if (existing.length) throw new Error('Los productos demo ya existen. Borra los datos de prueba antes de volver a cargar.');
  const temple = await run(db.from('products').select('*').eq('slug', 'metodo-temple').single());
  const specs = [
    ['Huerta en balcón', 'digital', 14990, 1900],
    ['Lámpara de sal', 'physical', 19990, 2500],
    ['Curso de pan de masa madre', 'digital', 29990, 3900],
  ];
  const products = await run(db.from('products').insert(specs.map(([name, type, clp, usd], i) => ({
    slug: slugs[i], name, type, status: 'active', is_test: true, currency: 'CLP', price: clp,
    prices: { CLP: { price: clp }, USD: { price: usd } }, gateways_cl: ['mercadopago', 'transfer'], gateways_intl: ['stripe', 'transfer'],
  }))).select('*'));
  products.unshift(temple);
  let seed = 20261110;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(random() * a.length)];
  const names = ['Camila', 'Valentina', 'Sofía', 'Martina', 'Daniela', 'Catalina', 'Javiera', 'Tomás', 'Matías', 'Diego', 'Andrés', 'Lucía'];
  const surnames = ['González', 'Muñoz', 'Rojas', 'Soto', 'Pérez', 'Silva', 'Morales', 'Vargas', 'Castro', 'Torres'];
  const sources = ['facebook', 'facebook', 'instagram', 'google', 'tiktok', 'directo', 'email'];
  const visits = [], orders = [], customers = [];
  const now = Date.now();
  for (let i = 0; i < 120; i++) customers.push({ email: `demo${i + 1}@ejemplo.cl`, name: `${pick(names)} ${pick(surnames)}`, country: i % 5 ? 'CL' : 'MX', is_test: true });
  const inserted = await run(db.from('customers').insert(customers).select('*'));
  for (let pi = 0; pi < products.length; pi++) {
    const product = products[pi];
    for (let i = 0; i < 1000; i++) {
      const session = `demo-${pi}-${i}`;
      const date = new Date(now - Math.floor(random() * 60 * 86400000));
      const created_at = date.toISOString();
      const source = pick(sources);
      const attr = { utm_source: source === 'directo' ? null : source, utm_medium: source === 'directo' ? null : source === 'email' ? 'email' : 'cpc', utm_campaign: source === 'directo' ? null : pick(['lanzamiento', 'oferta-primavera', 'remarketing', 'contenido']), utm_content: source === 'directo' ? null : pick(['video', 'imagen', 'historias']), fbclid: source === 'facebook' ? `demo-fb-${pi}-${i}` : null, gclid: source === 'google' ? `demo-g-${pi}-${i}` : null, ttclid: source === 'tiktok' ? `demo-tt-${pi}-${i}` : null };
      const base = { product_id: product.id, session_id: session, is_test: true, created_at, device: pick(['mobile', 'mobile', 'desktop']), ...attr };
      visits.push({ ...base, event: 'view' });
      if (i < 500) visits.push({ ...base, event: 'scroll_50' });
      if (i < 80) visits.push({ ...base, event: 'checkout_start' });
      if (i < 30) {
        visits.push({ ...base, event: 'checkout_submit' });
        const customer = inserted[pi * 30 + i], country = customer.country, currency = country === 'CL' ? 'CLP' : 'USD';
        const price = product.prices?.[currency]?.price || (currency === 'CLP' ? product.price : 2900);
        const extra = i % 10 < 3 ? (currency === 'CLP' ? 3990 : 500) : 0;
        const items = [{ id: product.slug, nombre: product.name, tipo: 'principal', precio: price, moneda: currency }];
        if (extra) items.push({ id: 'demo-adicional', nombre: 'Material complementario', tipo: 'adicional', precio: extra, moneda: currency });
        const status = i % 10 < 7 ? 'paid' : i % 10 === 7 ? 'pending' : i % 10 === 8 ? 'cancelled' : 'refunded';
        orders.push({ ...attr, is_test: true, product_id: product.id, customer_id: customer.id, product_name: product.name, product_type: product.type, email: customer.email, name: customer.name, country, currency, subtotal: price + extra, total: price + extra, items, gateway: country === 'CL' ? (i % 4 ? 'mercadopago' : 'transfer') : (i % 4 ? 'stripe' : 'transfer'), payment_status: status, paid_at: status === 'paid' ? created_at : null, created_at, session_id: session, fulfillment_status: status === 'paid' && product.type === 'digital' ? 'delivered_digital' : 'unfulfilled' });
      }
    }
  }
  await batches('visits', visits);
  await batches('orders', orders);
  console.log(`Cargados ${products.length} productos, ${visits.length} eventos y ${orders.length} órdenes de prueba.`);
}
