alter table products add column is_test boolean not null default false;
alter table customers add column is_test boolean not null default false;
alter table orders add column is_test boolean not null default false;
alter table visits add column is_test boolean not null default false;

update orders set is_test = true where lower(email) like '%@ejemplo.cl' or name ilike 'Prueba%';
update visits set is_test = true where utm_source = 'prueba';
update customers set is_test = true where lower(email) = 'prueba@ejemplo.cl';

drop index customers_email_key;
create unique index customers_email_mode_key on customers (lower(email), is_test);
create index products_test_idx on products (is_test, created_at);
create index customers_test_idx on customers (is_test);
create index orders_test_created_idx on orders (is_test, created_at desc);
create index orders_test_product_created_idx on orders (is_test, product_id, created_at desc);
create index visits_test_product_created_idx on visits (is_test, product_id, created_at desc);

create or replace view sales_daily with (security_invoker = true) as
  select date_trunc('day', paid_at at time zone 'America/Santiago')::date as day,
         product_id, currency, count(*) as orders, sum(total) as revenue, is_test
  from orders where payment_status = 'paid'
  group by 1, 2, 3, is_test;

create or replace view sales_by_campaign with (security_invoker = true) as
  select product_id, coalesce(utm_source, 'directo') as source,
         coalesce(utm_campaign, '—') as campaign, coalesce(utm_content, '—') as ad,
         count(*) filter (where payment_status = 'paid') as orders,
         coalesce(sum(total) filter (where payment_status = 'paid'), 0) as revenue,
         count(*) as attempts, is_test
  from orders group by 1, 2, 3, 4, is_test;
