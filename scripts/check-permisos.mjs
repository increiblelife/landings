// Verifica que la seguridad de la base se comporte como debe.
// Uso: node --env-file=.env.local scripts/check-permisos.mjs
import { createClient } from '@supabase/supabase-js';
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: pub, SUPABASE_SECRET_KEY: sec } = process.env;
const visitante = createClient(url, pub, { auth: { persistSession: false } });
const servidor  = createClient(url, sec, { auth: { persistSession: false } });

let fallas = 0;
const check = (ok, txt) => { console.log(`${ok ? '✓' : '✗'} ${txt}`); if (!ok) fallas++; };

// Producto de prueba creado por el servidor
const slug = 'prueba-permisos';
await servidor.from('products').delete().eq('slug', slug);
const { data: prod, error: e1 } = await servidor.from('products')
  .insert({ slug, name: 'Producto de prueba', type: 'digital', status: 'active', price: 9990 }).select().single();
check(!e1, 'El servidor puede crear productos' + (e1 ? ` (${e1.message})` : ''));

const { data: lista } = await visitante.from('products').select('slug').eq('slug', slug);
check(lista?.length === 1, 'El visitante ve productos activos');

await servidor.from('products').update({ status: 'draft' }).eq('id', prod.id);
const { data: oculto } = await visitante.from('products').select('slug').eq('slug', slug);
check(oculto?.length === 0, 'El visitante NO ve productos en borrador');

const { error: e2 } = await visitante.from('visits').insert({ product_id: prod.id, session_id: 'test', event: 'view' });
check(!e2, 'El visitante puede registrar una visita' + (e2 ? ` (${e2.message})` : ''));

const { data: ords, error: e3 } = await visitante.from('orders').select('id').limit(1);
check(!!e3 || ords?.length === 0, 'El visitante NO puede leer órdenes');
const { data: clis, error: e4 } = await visitante.from('customers').select('id').limit(1);
check(!!e4 || clis?.length === 0, 'El visitante NO puede leer clientes');
const { error: e5 } = await visitante.from('orders').insert({ product_id: prod.id, product_name: 'x', product_type: 'digital', currency: 'CLP', subtotal: 1, total: 1, email: 'a@b.c', name: 'x', country: 'CL' });
check(!!e5, 'El visitante NO puede crear órdenes directamente');

// Flujo de pago simulado: orden → pagada → evento + latido + totales del cliente
const { data: cli } = await servidor.from('customers').insert({ email: 'prueba@ejemplo.cl', name: 'Cliente Prueba', country: 'CL' }).select().single();
const { data: ord, error: e6 } = await servidor.from('orders').insert({
  product_id: prod.id, customer_id: cli.id, product_name: prod.name, product_type: 'digital', currency: 'CLP',
  subtotal: 9990, total: 9990, email: cli.email, name: cli.name, country: 'CL', gateway: 'test', utm_source: 'facebook', utm_campaign: 'prueba',
}).select().single();
check(!e6 && ord.order_number >= 1001, `El servidor crea órdenes (n.º ${ord?.order_number})`);
await servidor.from('orders').update({ payment_status: 'paid' }).eq('id', ord.id);
const { data: ev } = await servidor.from('order_events').select('type').eq('order_id', ord.id);
check(ev?.some(e => e.type === 'paid'), 'Al pagar se registra el evento "pagado"');
const { data: c2 } = await servidor.from('customers').select('orders_count,total_spent').eq('id', cli.id).single();
check(c2.orders_count === 1 && c2.total_spent === 9990, 'Al pagar se actualizan los totales del cliente');
const { data: camp } = await servidor.from('sales_by_campaign').select('*').eq('product_id', prod.id);
check(camp?.[0]?.orders === 1 && camp[0].source === 'facebook', 'La vista "ventas por campaña" cuenta la venta');

// Limpieza
await servidor.from('orders').delete().eq('id', ord.id);
await servidor.from('customers').delete().eq('id', cli.id);
await servidor.from('products').delete().eq('id', prod.id);
await servidor.from('heartbeats').delete().eq('source', 'sale');
console.log(fallas ? `\n${fallas} comprobación(es) fallaron.` : '\nTodo en orden. Datos de prueba borrados.');
process.exit(fallas ? 1 : 0);
