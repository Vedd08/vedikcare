-- Coupons, offers / festive offers, and the coupon discount on orders.
-- Same security model as the first migration: RLS on, no policies, no grants to anon/authenticated;
-- only the server (service role) reads or writes these tables. Money is integer paise.

-- ── Coupons ──────────────────────────────────────────────────────────────────
create type coupon_kind as enum ('percent', 'flat');

create table coupons (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),   -- stored upper-case
  description        text not null default '',
  kind               coupon_kind not null,
  -- percent: 1–90 (whole percent) · flat: paise off
  value              integer not null check (value > 0),
  -- percent coupons can be capped (paise); null = no cap
  max_discount_paise integer check (max_discount_paise is null or max_discount_paise > 0),
  min_order_paise    integer not null default 0 check (min_order_paise >= 0),
  starts_at          timestamptz,
  ends_at            timestamptz,
  usage_limit        integer check (usage_limit is null or usage_limit > 0),   -- total paid uses
  once_per_customer  boolean not null default false,                           -- by email or mobile
  used_count         integer not null default 0,                               -- paid orders only
  active             boolean not null default true,
  created_by         text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (kind <> 'percent' or value <= 90),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create trigger coupons_touch before update on coupons for each row execute function touch_updated_at();

-- ── Offers (shown on the website) ────────────────────────────────────────────
create type offer_kind as enum ('offer', 'festive');

create table offers (
  id           uuid primary key default gen_random_uuid(),
  kind         offer_kind not null default 'offer',
  festival     text not null default '',            -- e.g. "Diwali" (festive offers)
  theme        text not null default 'cocoa' check (theme in ('cocoa', 'gold', 'diwali', 'holi', 'rakhi', 'navratri', 'christmas', 'newyear')),
  title        text not null check (length(title) between 2 and 80),
  subtitle     text not null default '' check (length(subtitle) <= 200),
  badge        text not null default '' check (length(badge) <= 30),  -- e.g. "20% OFF"
  coupon_id    uuid references coupons(id) on delete set null,       -- code shown on the card
  cta_label    text not null default 'Shop now' check (length(cta_label) <= 30),
  show_banner  boolean not null default false,                       -- also in the top banner
  starts_at    timestamptz,
  ends_at      timestamptz,
  active       boolean not null default true,
  sort_order   integer not null default 0,
  created_by   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create trigger offers_touch before update on offers for each row execute function touch_updated_at();

-- ── Orders: the coupon applied (amount computed on the server) ───────────────
alter table orders
  add column coupon_id uuid references coupons(id) on delete set null,
  add column coupon_code text,
  add column coupon_discount_paise integer not null default 0 check (coupon_discount_paise >= 0);

alter table orders drop constraint orders_check2;
alter table orders add constraint orders_total_check check (total_paise = subtotal_paise - coupon_discount_paise + shipping_paise);
alter table orders add constraint orders_coupon_check check ((coupon_discount_paise = 0) = (coupon_code is null));
create index orders_coupon_idx on orders (coupon_id) where coupon_id is not null;

-- ── Mark paid: unchanged rules, plus a coupon use is counted when an order becomes paid ──
create or replace function mark_order_paid(
  p_order uuid,
  p_razorpay_order_id text,
  p_payment_id text,
  p_amount_paise integer,
  p_currency text,
  p_method text,
  p_source text,
  p_invoice_series text,
  p_invoice_draft boolean
) returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_reason text;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;

  if o.razorpay_order_id is distinct from p_razorpay_order_id then
    v_reason := 'razorpay_order_mismatch';
  elsif p_amount_paise is distinct from o.total_paise then
    v_reason := 'amount_mismatch';
  elsif upper(coalesce(p_currency, '')) <> o.currency then
    v_reason := 'currency_mismatch';
  end if;

  if v_reason is not null then
    update orders set needs_review = true, review_reason = v_reason where id = o.id;
    insert into order_events (order_id, type, source, detail)
    values (o.id, 'payment_mismatch', p_source, jsonb_build_object(
      'reason', v_reason, 'payment_id', p_payment_id, 'amount_paise', p_amount_paise,
      'expected_paise', o.total_paise, 'currency', p_currency));
    return 'mismatch';
  end if;

  if o.payment_status in ('paid', 'refunded', 'partially_refunded') then
    if o.razorpay_payment_id is distinct from p_payment_id then
      update orders set needs_review = true, review_reason = 'second_payment' where id = o.id;
      insert into order_events (order_id, type, source, detail)
      values (o.id, 'second_payment', p_source, jsonb_build_object('payment_id', p_payment_id));
    end if;
    return 'already_paid';
  end if;

  update orders set
    payment_status = 'paid',
    razorpay_payment_id = p_payment_id,
    payment_method = p_method,
    paid_at = now(),
    failure_code = null
  where id = o.id;

  if o.coupon_id is not null then
    update coupons set used_count = used_count + 1 where id = o.coupon_id;
  end if;

  insert into order_events (order_id, type, source, detail)
  values (o.id, 'paid', p_source, jsonb_build_object(
    'payment_id', p_payment_id, 'method', p_method, 'previous_status', o.payment_status,
    'coupon', o.coupon_code));

  perform allocate_invoice(o.id, p_invoice_series, p_invoice_draft, now());
  return 'paid';
end $$;

-- ── Lock down (as in the first migration) ────────────────────────────────────
alter table coupons enable row level security;
alter table offers  enable row level security;
revoke all on coupons, offers from anon, authenticated;
revoke all on function mark_order_paid(uuid, text, text, integer, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function mark_order_paid(uuid, text, text, integer, text, text, text, text, boolean) to service_role;
grant all on coupons, offers to service_role;
