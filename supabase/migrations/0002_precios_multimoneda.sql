-- 0002 — Precios por moneda (CLP para Chile, USD para el resto) y bonos del producto.
-- prices: {"CLP": {"price": 24990, "compare_at": 34990}, "USD": {"price": 2700, "compare_at": 3700}}
-- Montos en la unidad mínima de cada moneda: CLP sin decimales, USD en centavos.

alter table products       add column prices  jsonb not null default '{}'::jsonb;
alter table products       add column bonuses jsonb not null default '[]'::jsonb;  -- [{name, value: {CLP, USD}}]
alter table product_offers add column prices  jsonb not null default '{}'::jsonb;

-- La tabla de órdenes guarda el país elegido y la pasarela; agregamos el código de acceso
-- que se muestra en la página de gracias (no se puede adivinar).
alter table orders add column access_code text unique default encode(gen_random_bytes(12), 'hex');
