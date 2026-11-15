-- 0001_base.sql — Sistema central para todas las landings.
-- Una base, un panel: cada landing es una fila en `products`.
-- Las órdenes las crea solo el servidor (Edge Functions con la clave secreta);
-- el público solo puede leer productos activos y registrar visitas.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tipos
create type product_type       as enum ('digital', 'physical');
create type product_status     as enum ('draft', 'active', 'archived');
create type payment_status     as enum ('pending', 'paid', 'failed', 'cancelled', 'refunded');
create type fulfillment_status as enum ('unfulfilled', 'preparing', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'returned', 'delivered_digital');
create type gateway            as enum ('flow', 'mercadopago', 'stripe', 'paypal', 'transfer', 'test');

-- ---------------------------------------------------------------- administradores
-- Usuarios de Supabase Auth que pueden entrar al panel.
create table admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- productos (= landings)
create table products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name             text not null,
  type             product_type not null,
  status           product_status not null default 'draft',
  template         text not null default 'P4',          -- P1..P4, ver plantillas/BIBLIOTECA.md
  currency         text not null default 'CLP',
  price            integer not null check (price >= 0),  -- en la unidad mínima de la moneda (CLP sin decimales)
  compare_at_price integer check (compare_at_price is null or compare_at_price > price),
  content          jsonb not null default '{}'::jsonb,   -- textos, imágenes y secciones de la landing
  digital_asset    text,                                  -- ruta del archivo en Storage (solo digitales)
  gateways_cl      gateway[] not null default '{flow,transfer}',
  gateways_intl    gateway[] not null default '{stripe,transfer}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Packs, cantidades y bonos (escalera 1/2/3, "Más popular", etc.)
create table product_offers (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references products (id) on delete cascade,
  label            text not null,
  quantity         integer not null default 1 check (quantity > 0),
  price            integer not null check (price >= 0),
  compare_at_price integer,
  badge            text,                                  -- "Más popular", "Mejor valor"
  bonuses          jsonb not null default '[]'::jsonb,    -- [{nombre, valor}]
  is_default       boolean not null default false,
  sort             integer not null default 0,
  active           boolean not null default true
);
create index on product_offers (product_id, sort);

-- ---------------------------------------------------------------- clientes
create table customers (
  id             uuid primary key default gen_random_uuid(),
  email          text not null,
  name           text,
  phone          text,
  country        text,                                    -- ISO 3166-1 alfa-2, ej. CL
  tax_id         text,                                    -- RUT u otro identificador para boleta
  accepts_marketing boolean not null default false,
  orders_count   integer not null default 0,
  total_spent    bigint  not null default 0,
  first_order_at timestamptz,
  last_order_at  timestamptz,
  created_at     timestamptz not null default now()
);
create unique index customers_email_key on customers (lower(email));

-- ---------------------------------------------------------------- órdenes
create sequence order_number_seq start 1001;

create table orders (
  id                 uuid primary key default gen_random_uuid(),
  order_number       integer not null unique default nextval('order_number_seq'),
  product_id         uuid not null references products (id),
  offer_id           uuid references product_offers (id),
  customer_id        uuid references customers (id),

  -- qué se compró (copia al momento de la compra)
  product_name       text not null,
  product_type       product_type not null,
  offer_label        text,
  quantity           integer not null default 1,
  currency           text not null,
  subtotal           integer not null,
  discount           integer not null default 0,
  shipping_cost      integer not null default 0,
  total              integer not null,

  -- pago
  payment_status     payment_status not null default 'pending',
  gateway            gateway,
  gateway_payment_id text,
  gateway_raw        jsonb,
  paid_at            timestamptz,

  -- cliente (copia al momento de la compra)
  email              text not null,
  name               text not null,
  phone              text,
  country            text not null,
  tax_id             text,

  -- envío (solo físicos)
  ship_address1      text,
  ship_address2      text,
  ship_city          text,                                -- comuna / ciudad
  ship_region        text,                                -- región / estado
  ship_postal_code   text,
  ship_notes         text,

  -- entrega
  fulfillment_status fulfillment_status not null default 'unfulfilled',
  download_token     uuid unique default gen_random_uuid(),  -- link de descarga (digitales)
  download_count     integer not null default 0,
  delivered_at       timestamptz,

  -- de dónde vino la venta
  utm_source         text,
  utm_medium         text,
  utm_campaign       text,
  utm_content        text,                                -- normalmente el anuncio
  utm_term           text,
  fbclid             text,
  gclid              text,
  ttclid             text,
  referrer           text,
  landing_url        text,
  session_id         text,
  user_agent         text,
  ip_country         text,

  notes              text,                                -- notas internas
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index on orders (created_at desc);
create index on orders (product_id, created_at desc);
create index on orders (payment_status);
create index on orders (lower(email));
create index on orders (utm_campaign, utm_content);
create unique index orders_gateway_payment_key on orders (gateway, gateway_payment_id) where gateway_payment_id is not null;

-- Historial de todo lo que le pasa a una orden (alimenta la línea de tiempo de "Sigue tu pedido")
create table order_events (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references orders (id) on delete cascade,
  type       text not null,                               -- created, paid, failed, shipped, email_sent, note...
  public     boolean not null default false,              -- visible para el cliente en el seguimiento
  message    text,
  data       jsonb,
  created_at timestamptz not null default now()
);
create index on order_events (order_id, created_at);

-- ---------------------------------------------------------------- envíos (físicos)
create table shipments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references orders (id) on delete cascade,
  carrier         text,                                   -- Starken, Chilexpress, Blue Express, Correos, Cainiao...
  tracking_number text,
  tracking_url    text,
  status          fulfillment_status not null default 'shipped',
  shipped_at      timestamptz default now(),
  delivered_at    timestamptz,
  last_checkpoint jsonb,                                  -- último evento del transportista (17TRACK/AfterShip)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on shipments (order_id);
create index on shipments (tracking_number);

-- ---------------------------------------------------------------- visitas y embudo
create table visits (
  id           bigint generated always as identity primary key,
  product_id   uuid not null references products (id) on delete cascade,
  session_id   text not null,
  event        text not null check (event in ('view', 'scroll_50', 'cta_click', 'checkout_start', 'checkout_submit')),
  utm_source   text,
  utm_medium   text,
  utm_campaign text,
  utm_content  text,
  utm_term     text,
  fbclid       text,
  gclid        text,
  ttclid       text,
  referrer     text,
  path         text,
  device       text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  created_at   timestamptz not null default now()
);
create index on visits (product_id, created_at desc);
create index on visits (session_id);

-- ---------------------------------------------------------------- actividad (evita la pausa de Supabase)
create table heartbeats (
  id         bigint generated always as identity primary key,
  source     text not null check (source in ('cron', 'manual', 'sale')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- automatismos
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger products_touch  before update on products  for each row execute function touch_updated_at();
create trigger orders_touch    before update on orders    for each row execute function touch_updated_at();
create trigger shipments_touch before update on shipments for each row execute function touch_updated_at();

-- Al pasar una orden a "pagada": fecha de pago, totales del cliente, evento y latido.
create or replace function on_order_paid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    new.paid_at := coalesce(new.paid_at, now());
    update customers set
      orders_count   = orders_count + 1,
      total_spent    = total_spent + new.total,
      first_order_at = coalesce(first_order_at, now()),
      last_order_at  = now()
    where id = new.customer_id;
    insert into order_events (order_id, type, public, message)
      values (new.id, 'paid', true, 'Pago confirmado');
    insert into heartbeats (source) values ('sale');
  end if;
  if new.fulfillment_status is distinct from old.fulfillment_status then
    insert into order_events (order_id, type, public, message, data)
      values (new.id, 'status', true, new.fulfillment_status::text, jsonb_build_object('from', old.fulfillment_status));
  end if;
  return new;
end $$;
create trigger orders_paid before update on orders for each row execute function on_order_paid();

-- ---------------------------------------------------------------- vistas para el panel
create view sales_daily with (security_invoker = true) as
  select date_trunc('day', paid_at at time zone 'America/Santiago')::date as day,
         product_id, currency, count(*) as orders, sum(total) as revenue
  from orders where payment_status = 'paid'
  group by 1, 2, 3;

create view sales_by_campaign with (security_invoker = true) as
  select product_id,
         coalesce(utm_source, 'directo') as source,
         coalesce(utm_campaign, '—')     as campaign,
         coalesce(utm_content, '—')      as ad,
         count(*) filter (where payment_status = 'paid')               as orders,
         coalesce(sum(total) filter (where payment_status = 'paid'), 0) as revenue,
         count(*)                                                       as attempts
  from orders
  group by 1, 2, 3, 4;

-- ---------------------------------------------------------------- seguridad (RLS)
alter table admin_users    enable row level security;
alter table products       enable row level security;
alter table product_offers enable row level security;
alter table customers      enable row level security;
alter table orders         enable row level security;
alter table order_events   enable row level security;
alter table shipments      enable row level security;
alter table visits         enable row level security;
alter table heartbeats     enable row level security;

-- Público: leer productos activos y sus ofertas; registrar visitas.
create policy "publico lee productos activos" on products       for select to anon, authenticated using (status = 'active' or is_admin());
create policy "publico lee ofertas activas"   on product_offers for select to anon, authenticated
  using ((active and exists (select 1 from products p where p.id = product_id and p.status = 'active')) or is_admin());
create policy "publico registra visitas"      on visits         for insert to anon, authenticated with check (true);

-- Administrador: todo.
create policy "admin productos"  on products       for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin ofertas"    on product_offers for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin clientes"   on customers      for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin ordenes"    on orders         for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin eventos"    on order_events   for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin envios"     on shipments      for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin visitas"    on visits         for select to authenticated using (is_admin());
create policy "admin latidos"    on heartbeats     for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin se ve"      on admin_users    for select to authenticated using (user_id = auth.uid());

-- Permisos explícitos (la exposición automática de tablas está desactivada).
grant usage on schema public to anon, authenticated, service_role;
grant select on products, product_offers to anon, authenticated;
grant insert on visits to anon, authenticated;
grant select, insert, update, delete on products, product_offers, customers, orders, order_events, shipments, heartbeats to authenticated;
grant select on visits, admin_users, sales_daily, sales_by_campaign to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on function is_admin() to anon, authenticated;
