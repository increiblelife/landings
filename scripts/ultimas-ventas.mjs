// Muestra las últimas órdenes y el embudo de visitas. Uso: node --env-file=.env.local scripts/ultimas-ventas.mjs
import { createClient } from '@supabase/supabase-js';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: orders } = await db.from('orders')
  .select('order_number, payment_status, fulfillment_status, total, currency, gateway, country, utm_source, utm_campaign, utm_content, fbclid, created_at, paid_at')
  .order('created_at', { ascending: false }).limit(5);
console.table(orders);
const { data: ev } = await db.from('visits').select('event');
const count = {}; for (const v of ev || []) count[v.event] = (count[v.event] || 0) + 1;
console.log('Embudo:', count);
