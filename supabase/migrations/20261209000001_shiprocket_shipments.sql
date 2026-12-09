-- Shiprocket shipments: each paid order is sent to Shiprocket, and Shiprocket's tracking webhook
-- moves it along New → Packed → Shipped → Delivered (server/shiprocket-orders.ts).
alter table orders
  add column shiprocket_order_id    bigint,
  add column shiprocket_shipment_id bigint,
  -- When the order was created in Shiprocket (null = not sent yet).
  add column shiprocket_at          timestamptz,
  -- Latest courier event, as Shiprocket labels it ("IN TRANSIT", "OUT FOR DELIVERY", …).
  add column courier_status         text check (courier_status is null or length(courier_status) <= 80),
  add column courier_status_at      timestamptz,
  -- The courier's estimated delivery time, when it gives one.
  add column courier_etd            timestamptz;

create unique index orders_shiprocket_order_idx on orders (shiprocket_order_id) where shiprocket_order_id is not null;
create index orders_tracking_no_idx on orders (tracking_no) where tracking_no is not null;

-- ── Courier update (Shiprocket webhook) ──────────────────────────────────────
-- Records the latest courier event and moves the order forward (never back) to p_to, filling in the
-- timestamps of any step it skipped (a webhook can be missed). Older events arriving late don't
-- overwrite a newer status. p_to may be null (an event that doesn't change the stage).
-- Returns: 'advanced' | 'updated' | 'stale' | 'not_paid' | 'not_found'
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
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status <> 'paid' then return 'not_paid'; end if;
  if o.courier_status_at is not null and p_status_at is not null and p_status_at < o.courier_status_at then
    return 'stale';
  end if;

  v_rank_from := array_position(array['new', 'packed', 'shipped', 'delivered']::fulfilment_status[], o.fulfilment_status);
  v_rank_to := coalesce(array_position(array['new', 'packed', 'shipped', 'delivered']::fulfilment_status[], p_to), 0);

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
    delivered_at = case when v_rank_to >= 4 and v_rank_to > v_rank_from then coalesce(delivered_at, now()) else delivered_at end
  where id = o.id;

  if v_rank_to > v_rank_from then
    insert into order_events (order_id, type, source, detail)
    values (o.id, p_to::text, 'courier', jsonb_build_object('status', p_status, 'tracking_no', nullif(trim(p_tracking), '')));
    return 'advanced';
  end if;
  if o.courier_status is distinct from nullif(left(trim(p_status), 80), '') then
    insert into order_events (order_id, type, source, detail)
    values (o.id, 'courier_status', 'courier', jsonb_build_object('status', p_status));
  end if;
  return 'updated';
end $$;

revoke all on function courier_update(uuid, fulfilment_status, text, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function courier_update(uuid, fulfilment_status, text, text, text, text, timestamptz, timestamptz) to service_role;
