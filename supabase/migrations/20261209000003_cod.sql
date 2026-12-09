-- Cash on delivery (decided 9 Dec 2026: ₹100 COD charge per box, COD_FEE_PAISE_PER_BOX in src/content/site.ts).
alter table orders
  add column cod_fee_paise integer not null default 0 check (cod_fee_paise >= 0);

alter table orders drop constraint orders_total_check;
alter table orders add constraint orders_total_check
  check (total_paise = subtotal_paise - coupon_discount_paise + shipping_paise + cod_fee_paise);
-- Only COD orders carry the charge (and a COD order is never paid through Razorpay).
alter table orders add constraint orders_cod_fee_check check (cod_fee_paise = 0 or coalesce(payment_method, '') = 'cod');

create index orders_cod_idx on orders (created_at) where payment_status = 'cod';

-- ── Confirm a COD order (instead of mark_order_paid) ─────────────────────────
-- created → cod; counts the coupon use and allocates the invoice, as a payment would.
-- Returns: 'confirmed' | 'already' | 'not_found' | 'invalid'
create or replace function confirm_cod_order(p_order uuid, p_invoice_series text, p_invoice_draft boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status = 'cod' then return 'already'; end if;
  if o.payment_status <> 'created' or o.razorpay_order_id is not null then return 'invalid'; end if;

  update orders set payment_status = 'cod', payment_method = 'cod' where id = o.id;
  if o.coupon_id is not null then
    update coupons set used_count = used_count + 1 where id = o.coupon_id;
  end if;
  insert into order_events (order_id, type, source, detail)
  values (o.id, 'cod_confirmed', 'checkout', jsonb_build_object('cod_fee_paise', o.cod_fee_paise, 'to_collect_paise', o.total_paise, 'coupon', o.coupon_code));
  perform allocate_invoice(o.id, p_invoice_series, p_invoice_draft, now());
  return 'confirmed';
end $$;

-- ── Post-payment lease: COD orders get the same emails / invoice / Shiprocket steps ──
create or replace function claim_post_payment(p_order uuid, p_lease_seconds integer default 120)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  update orders
     set post_payment_lock_until = now() + make_interval(secs => p_lease_seconds),
         post_payment_attempts = post_payment_attempts + 1
   where id = p_order
     and payment_status in ('paid', 'cod', 'refunded', 'partially_refunded')
     and (post_payment_lock_until is null or post_payment_lock_until < now())
  returning id into v_id;
  return v_id is not null;
end $$;

-- ── Fulfilment (admin): COD orders are fulfilled like paid ones; delivered = cash collected ──
create or replace function advance_fulfilment(p_order uuid, p_to fulfilment_status, p_courier text, p_tracking text, p_actor text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status not in ('paid', 'cod') then return 'not_paid'; end if;
  if not ((o.fulfilment_status = 'new' and p_to = 'packed')
       or (o.fulfilment_status = 'packed' and p_to = 'shipped')
       or (o.fulfilment_status = 'shipped' and p_to = 'delivered')) then
    return 'invalid_transition';
  end if;
  if p_to = 'shipped' and (coalesce(trim(p_courier), '') = '' or coalesce(trim(p_tracking), '') = '') then
    return 'tracking_required';
  end if;

  update orders set
    fulfilment_status = p_to,
    packed_at    = case when p_to = 'packed'    then now() else packed_at end,
    shipped_at   = case when p_to = 'shipped'   then now() else shipped_at end,
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end,
    courier      = case when p_to = 'shipped'   then trim(p_courier) else courier end,
    tracking_no  = case when p_to = 'shipped'   then trim(p_tracking) else tracking_no end,
    payment_status = case when p_to = 'delivered' and o.payment_status = 'cod' then 'paid'::payment_status else payment_status end,
    paid_at      = case when p_to = 'delivered' and o.payment_status = 'cod' then now() else paid_at end
  where id = o.id;

  insert into order_events (order_id, type, source, actor, detail)
  values (o.id, p_to::text, 'admin', p_actor,
    case when p_to = 'shipped' then jsonb_build_object('courier', trim(p_courier), 'tracking_no', trim(p_tracking)) else '{}'::jsonb end);
  if p_to = 'delivered' and o.payment_status = 'cod' then
    insert into order_events (order_id, type, source, actor, detail)
    values (o.id, 'cod_collected', 'admin', p_actor, jsonb_build_object('amount_paise', o.total_paise));
  end if;
  return 'ok';
end $$;

-- ── Courier update (Shiprocket webhook): as before, plus COD → paid on delivery ──
create or replace function courier_update(
  p_order uuid,
  p_to fulfilment_status,
  p_courier text,
  p_tracking text,
  p_tracking_url text,
  p_status text,
  p_status_at timestamptz,
  p_etd timestamptz
) returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_rank_from integer;
  v_rank_to integer;
  v_url text := case when p_tracking_url ~ '^https://' and length(p_tracking_url) <= 500 then p_tracking_url end;
  v_collect boolean;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status not in ('paid', 'cod') then return 'not_paid'; end if;
  if o.courier_status_at is not null and p_status_at is not null and p_status_at < o.courier_status_at then
    return 'stale';
  end if;

  v_rank_from := array_position(array['new', 'packed', 'shipped', 'delivered']::fulfilment_status[], o.fulfilment_status);
  v_rank_to := coalesce(array_position(array['new', 'packed', 'shipped', 'delivered']::fulfilment_status[], p_to), 0);
  v_collect := o.payment_status = 'cod' and v_rank_to = 4 and v_rank_to > v_rank_from;

  update orders set
    courier           = coalesce(nullif(trim(p_courier), ''), courier),
    tracking_no       = coalesce(nullif(trim(p_tracking), ''), tracking_no),
    tracking_url      = coalesce(v_url, tracking_url),
    courier_status    = coalesce(nullif(left(trim(p_status), 80), ''), courier_status),
    courier_status_at = coalesce(p_status_at, now()),
    courier_etd       = coalesce(p_etd, courier_etd),
    fulfilment_status = case when v_rank_to > v_rank_from then p_to else fulfilment_status end,
    packed_at    = case when v_rank_to >= 2 and v_rank_to > v_rank_from then coalesce(packed_at, now()) else packed_at end,
    shipped_at   = case when v_rank_to >= 3 and v_rank_to > v_rank_from then coalesce(shipped_at, now()) else shipped_at end,
    delivered_at = case when v_rank_to >= 4 and v_rank_to > v_rank_from then coalesce(delivered_at, now()) else delivered_at end,
    payment_status = case when v_collect then 'paid'::payment_status else payment_status end,
    paid_at        = case when v_collect then now() else paid_at end
  where id = o.id;

  if v_rank_to > v_rank_from then
    insert into order_events (order_id, type, source, detail)
    values (o.id, p_to::text, 'courier', jsonb_build_object('status', p_status, 'tracking_no', nullif(trim(p_tracking), '')));
    if v_collect then
      insert into order_events (order_id, type, source, detail)
      values (o.id, 'cod_collected', 'courier', jsonb_build_object('amount_paise', o.total_paise));
    end if;
    return 'advanced';
  end if;
  if o.courier_status is distinct from nullif(left(trim(p_status), 80), '') then
    insert into order_events (order_id, type, source, detail)
    values (o.id, 'courier_status', 'courier', jsonb_build_object('status', p_status));
  end if;
  return 'updated';
end $$;

revoke all on function confirm_cod_order(uuid, text, boolean) from public, anon, authenticated;
grant execute on function confirm_cod_order(uuid, text, boolean) to service_role;
