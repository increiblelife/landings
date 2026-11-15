-- Copia inmutable de los artículos y precios al crear la orden.
-- products.bonuses conserva el catálogo; RLS de orders sigue vigente.
alter table orders add column items jsonb not null default '[]'::jsonb;
