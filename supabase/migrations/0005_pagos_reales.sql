-- Pagos reales: datos de la pasarela en la orden y protección contra órdenes duplicadas.

alter table orders
  add column if not exists gateway_preference_id text,        -- "botón de pago" creado en la pasarela
  add column if not exists gateway_checkout_url  text,        -- a dónde va la persona a pagar
  add column if not exists idempotency_key       text,        -- mismo checkout repetido = misma orden
  add column if not exists paid_at               timestamptz,
  add column if not exists refunded_at           timestamptz;

-- Doble clic o reintento del navegador: la segunda orden idéntica choca con este índice.
create unique index if not exists orders_idempotency_key on orders (idempotency_key) where idempotency_key is not null;
