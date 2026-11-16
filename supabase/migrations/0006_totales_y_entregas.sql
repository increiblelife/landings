-- 1) Totales por cliente separados por moneda (antes se sumaban pesos con centavos de dólar).
-- 2) Al reembolsar, el total del cliente baja.
-- 3) Depósito privado para los archivos que se entregan a quien paga.

-- Lo gastado por moneda: {"CLP": 24990, "USD": 2700}. Parte vacío y se llena con las ventas nuevas.
alter table customers add column if not exists spent jsonb not null default '{}'::jsonb;
comment on column customers.spent is 'Total pagado por moneda, en la unidad mínima de cada una';
comment on column customers.total_spent is 'Solo pesos chilenos (CLP). Para otras monedas usar spent';

create or replace function on_order_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare cur text := new.currency::text;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    new.paid_at := coalesce(new.paid_at, now());
    update customers set
      orders_count   = orders_count + 1,
      total_spent    = total_spent + case when cur = 'CLP' then new.total else 0 end,
      spent          = jsonb_set(spent, array[cur], to_jsonb(coalesce((spent ->> cur)::bigint, 0) + new.total)),
      first_order_at = coalesce(first_order_at, now()),
      last_order_at  = now()
    where id = new.customer_id;
    insert into order_events (order_id, type, public, message)
      values (new.id, 'paid', true, 'Pago confirmado');
    insert into heartbeats (source) values ('sale');
  end if;
  if new.payment_status = 'refunded' and old.payment_status = 'paid' then
    update customers set
      orders_count = greatest(orders_count - 1, 0),
      total_spent  = greatest(total_spent - case when cur = 'CLP' then new.total else 0 end, 0),
      spent        = jsonb_set(spent, array[cur], to_jsonb(greatest(coalesce((spent ->> cur)::bigint, 0) - new.total, 0)))
    where id = new.customer_id;
  end if;
  if new.fulfillment_status is distinct from old.fulfillment_status then
    insert into order_events (order_id, type, public, message, data)
      values (new.id, 'status', true, new.fulfillment_status::text, jsonb_build_object('from', old.fulfillment_status));
  end if;
  return new;
end $$;

-- Depósito privado: sin políticas de acceso, solo el servidor (con la clave secreta) puede leer o subir.
-- Límite de 50 MB por archivo (el del plan gratuito de Supabase).
insert into storage.buckets (id, name, public, file_size_limit)
values ('entregas', 'entregas', false, 52428800)
on conflict (id) do nothing;
