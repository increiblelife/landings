// Carga/actualiza un producto a partir de landings/<slug>/producto.json.
// Uso: node --env-file=.env.local scripts/seed-metodo-temple.mjs [slug]
// Este script escribe en Supabase al ejecutarse; aquí solo queda preparado.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const root = fileURLToPath(new URL('..', import.meta.url));
const slug = process.argv[2] || 'metodo-temple';
const p = JSON.parse(await readFile(join(root, 'landings', slug, 'producto.json'), 'utf8'));
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const product = {
  slug: p.slug, name: p.nombre, type: p.tipo || 'digital', status: 'active', template: 'P4',
  currency: 'CLP', price: p.precios.CLP.price, compare_at_price: p.precios.CLP.compare_at,
  prices: p.precios,
  bonuses: p.bonos || [],
  gateways_cl: p.pasarelas.CL, gateways_intl: p.pasarelas.internacional,
  content: { tagline: p.tagline || '', guarantee_days: p.garantia?.dias || 0 },
};
const updating = process.argv.includes('--actualizar');
const query = updating
  ? db.from('products').update({ price: product.price, compare_at_price: product.compare_at_price, prices: product.prices, bonuses: product.bonuses }).eq('slug', slug)
  : db.from('products').upsert(product, { onConflict: 'slug' });
const { data, error } = await query.select('id, slug, status').single();
if (error) { console.error(error.message); process.exit(1); }
console.log('Producto listo:', data);
