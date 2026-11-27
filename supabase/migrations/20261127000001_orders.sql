-- VedikCare orders, payments, invoices.
--
-- Security model: every table has RLS enabled and NO policies, and anon/authenticated have no
-- grants, so the browser can never read or write these tables. Only the server functions, using
-- the service-role key, touch them. All money is integer paise.

create extension if not exists pgcrypto with schema extensions;

-- ── Types ────────────────────────────────────────────────────────────────────
create type payment_status as enum (
  'created',            -- order created, no successful payment yet
  'paid',
  'failed',             -- last attempt failed; the customer may retry (can still become paid)
  'abandoned',          -- no payment 30 min after creation (can still become paid: late UPI capture)
  'refunded',
  'partially_refunded'
);
create type fulfilment_status as enum ('new', 'packed', 'shipped', 'delivered');

-- ── Orders ───────────────────────────────────────────────────────────────────
create sequence order_no_seq start 1;

create table orders (
  id                 uuid primary key default gen_random_uuid(),
  order_no           text not null unique default ('VC-' || lpad(nextval('order_no_seq')::text, 6, '0')),
  -- Unguessable token for the customer's order page (/order/:token).
  public_token       text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  is_test            boolean not null default true,

  -- Customer (guest) — only what is needed to deliver and invoice.
  email              text not null,
  mobile             text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  name               text not null,
  line1              text not null,
  line2              text not null,
  landmark           text not null default '',
  pincode            text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  city               text not null,
  state              text not null,
  state_code         text not null check (state_code ~ '^[0-9]{2}$'),
  gstin              text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  business_name      text,

  -- Amounts (paise), computed on the server from config.
  qty                integer not null check (qty between 1 and 10),
  unit_price_paise   integer not null check (unit_price_paise > 0),
  unit_mrp_paise     integer not null check (unit_mrp_paise > 0),
  subtotal_paise     integer not null,
  discount_paise     integer not null,
  shipping_paise     integer not null default 0,
  total_paise        integer not null check (total_paise >= 100),
  currency           text not null default 'INR',
  refunded_paise     integer not null default 0,

  -- Payment
  payment_status     payment_status not null default 'created',
  razorpay_order_id  text unique,
  razorpay_payment_id text,
  payment_method     text,
  paid_at            timestamptz,
  failed_at          timestamptz,
  failure_code       text,
  needs_review       boolean not null default false,
  review_reason      text,
  credit_note_required boolean not null default false,

  -- Fulfilment
  fulfilment_status  fulfilment_status not null default 'new',
  courier            text,
  tracking_no        text,
  packed_at          timestamptz,
  shipped_at         timestamptz,
  delivered_at       timestamptz,

  -- Post-payment steps: each runs once (its *_at is set when done); a lease stops two
  -- runners (verify + webhook) from working on the same order at the same time.
  invoice_pdf_at     timestamptz,
  customer_email_at  timestamptz,
  admin_email_at     timestamptz,
  whatsapp_at        timestamptz,
  post_payment_attempts integer not null default 0,
  post_payment_error text,
  post_payment_lock_until timestamptz,

  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  check (subtotal_paise = unit_price_paise * qty),
  check (discount_paise = (unit_mrp_paise - unit_price_paise) * qty),
  check (total_paise = subtotal_paise + shipping_paise),
  check ((gstin is null) = (business_name is null))
);

create index orders_created_idx on orders (created_at desc);
create index orders_status_idx on orders (payment_status, fulfilment_status);
create index orders_mobile_idx on orders (mobile);
create index orders_email_idx on orders (lower(email));
create index orders_pending_post_payment_idx on orders (paid_at)
  where payment_status = 'paid' and (invoice_pdf_at is null or customer_email_at is null or admin_email_at is null);

-- ── Order events (status + audit timeline) ───────────────────────────────────
create table order_events (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references orders(id) on delete cascade,
  type        text not null,          -- e.g. created, paid, payment_failed, packed, shipped, email_sent
  source      text not null,          -- verify | webhook | admin | system | seed
  detail      jsonb not null default '{}'::jsonb,  -- never customer PII
  actor       text,                   -- admin email for admin actions
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on order_events (order_id, created_at);

-- ── Invoices ─────────────────────────────────────────────────────────────────
-- Numbers are allocated from a per-(series, financial year) counter row, inside the same
-- transaction that marks the order paid: the row lock serialises allocations and a rollback
-- also rolls the counter back, so there are never gaps or duplicates.
create table invoice_counters (
  series   text not null,   -- 'TEST' in test mode; the CA-approved prefix (e.g. 'VC') in live mode
  fy       text not null,   -- '26-27'
  last_no  integer not null default 0,
  primary key (series, fy)
);

create table invoices (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null unique references orders(id) on delete restrict,
  invoice_no       text not null unique,
  series           text not null,
  fy               text not null,
  seq              integer not null,
  is_draft         boolean not null,   -- true for test-mode / incomplete GST details (watermarked)
  issued_at        timestamptz not null default now(),
  -- Filled when the PDF is generated (server-side GST maths).
  place_of_supply_code text,
  gst_rate_bp      integer,            -- basis points (1800 = 18%); null while the rate is pending
  taxable_paise    integer,
  cgst_paise       integer,
  sgst_paise       integer,
  igst_paise       integer,
  pdf_path         text,
  unique (series, fy, seq)
);

-- ── Refunds (from Razorpay webhooks; issued in the Razorpay dashboard) ───────
create table refunds (
  refund_id    text primary key,       -- rfnd_…
  order_id     uuid not null references orders(id) on delete cascade,
  payment_id   text not null,
  amount_paise integer not null check (amount_paise > 0),
  status       text not null,          -- created | processed | failed
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── Webhook idempotency ──────────────────────────────────────────────────────
-- A row is inserted when an event arrives; it is skipped only once processed_at is set, so a
-- delivery whose processing failed is re-run when Razorpay retries it.
create table webhook_events (
  event_id      text primary key,       -- x-razorpay-event-id
  event_type    text not null,
  order_ref     text,                   -- razorpay order id (no PII)
  payment_ref   text,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  attempts      integer not null default 0,
  last_error    text
);

-- ── Rate limits (fixed windows; keys are salted hashes, never raw IPs/emails) ─
create table rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (key, window_start)
);

-- ── Settings ─────────────────────────────────────────────────────────────────
create table settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ── Lock everything down ─────────────────────────────────────────────────────
alter table orders           enable row level security;
alter table order_events     enable row level security;
alter table invoice_counters enable row level security;
alter table invoices         enable row level security;
alter table refunds          enable row level security;
alter table webhook_events   enable row level security;
alter table rate_limits      enable row level security;
alter table settings         enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger orders_touch before update on orders for each row execute function touch_updated_at();
create trigger refunds_touch before update on refunds for each row execute function touch_updated_at();

-- Indian financial year label ('26-27') for a timestamp, in IST.
create or replace function fy_label(ts timestamptz) returns text language sql immutable as $$
  select case
    when extract(month from ts at time zone 'Asia/Kolkata') >= 4
      then to_char(ts at time zone 'Asia/Kolkata', 'YY') || '-' || to_char((ts at time zone 'Asia/Kolkata') + interval '1 year', 'YY')
    else to_char((ts at time zone 'Asia/Kolkata') - interval '1 year', 'YY') || '-' || to_char(ts at time zone 'Asia/Kolkata', 'YY')
  end
$$;

-- ── Invoice number allocation ────────────────────────────────────────────────
-- Returns the invoice row for the order (allocating a number if it has none yet).
create or replace function allocate_invoice(p_order uuid, p_series text, p_is_draft boolean, p_at timestamptz default now())
returns invoices
language plpgsql security definer set search_path = public as $$
declare
  v_inv invoices;
  v_fy  text := fy_label(p_at);
  v_no  integer;
begin
  select * into v_inv from invoices where order_id = p_order;
  if found then return v_inv; end if;

  insert into invoice_counters as c (series, fy, last_no) values (p_series, v_fy, 1)
  on conflict (series, fy) do update set last_no = c.last_no + 1
  returning last_no into v_no;

  insert into invoices (order_id, invoice_no, series, fy, seq, is_draft, issued_at)
  values (p_order, p_series || '/' || v_fy || '/' || lpad(v_no::text, 4, '0'), p_series, v_fy, v_no, p_is_draft, p_at)
  returning * into v_inv;
  return v_inv;
end $$;

-- ── Mark paid (the one idempotent step shared by /verify and the webhook) ────
-- Rules:
--   • the payment must belong to our Razorpay order and match the stored amount + currency,
--     otherwise the order is flagged for admin review and NOT marked paid;
--   • created / failed / abandoned → paid (late UPI captures and out-of-order events are fine);
--   • paid / refunded / partially_refunded are never changed here (idempotent no-op);
--   • the invoice number is allocated in the same transaction.
-- Returns: 'paid' | 'already_paid' | 'mismatch' | 'not_found'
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
      -- A second capture on one order should be impossible; flag it if it ever happens.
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

  insert into order_events (order_id, type, source, detail)
  values (o.id, 'paid', p_source, jsonb_build_object(
    'payment_id', p_payment_id, 'method', p_method, 'previous_status', o.payment_status));

  perform allocate_invoice(o.id, p_invoice_series, p_invoice_draft, now());
  return 'paid';
end $$;

-- ── Mark failed: never downgrades a paid / refunded order ─────────────────────
-- Returns: 'failed' | 'ignored_paid' | 'not_found'
create or replace function mark_order_failed(p_order uuid, p_payment_id text, p_code text, p_source text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;

  insert into order_events (order_id, type, source, detail)
  values (o.id, 'payment_failed', p_source, jsonb_build_object('payment_id', p_payment_id, 'code', p_code));

  if o.payment_status in ('paid', 'refunded', 'partially_refunded') then
    return 'ignored_paid';
  end if;

  update orders set payment_status = 'failed', failed_at = now(), failure_code = p_code where id = o.id;
  return 'failed';
end $$;

-- ── Abandon unpaid orders older than p_minutes (cron) ────────────────────────
create or replace function abandon_stale_orders(p_minutes integer default 30)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  with stale as (
    update orders set payment_status = 'abandoned'
    where payment_status = 'created' and created_at < now() - make_interval(mins => p_minutes)
    returning id
  ), ev as (
    insert into order_events (order_id, type, source, detail)
    select id, 'abandoned', 'system', jsonb_build_object('after_minutes', p_minutes) from stale
  )
  select count(*) into v_count from stale;
  return v_count;
end $$;

-- ── Refunds (webhook) ────────────────────────────────────────────────────────
-- Records/updates a refund and recomputes the order's refunded total from processed refunds.
-- An invoiced order that gets a refund needs a GST credit note (flagged for the admin).
create or replace function record_refund(p_order uuid, p_refund_id text, p_payment_id text, p_amount_paise integer, p_status text, p_source text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_refunded integer;
  v_has_invoice boolean;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;

  insert into refunds (refund_id, order_id, payment_id, amount_paise, status)
  values (p_refund_id, p_order, p_payment_id, p_amount_paise, p_status)
  on conflict (refund_id) do update set status = excluded.status, amount_paise = excluded.amount_paise;

  select coalesce(sum(amount_paise), 0) into v_refunded from refunds where order_id = p_order and status = 'processed';
  select exists(select 1 from invoices where order_id = p_order) into v_has_invoice;

  update orders set
    refunded_paise = v_refunded,
    payment_status = case
      when v_refunded = 0 then payment_status
      when v_refunded >= total_paise then 'refunded'::payment_status
      else 'partially_refunded'::payment_status end,
    credit_note_required = credit_note_required or (v_refunded > 0 and v_has_invoice)
  where id = p_order;

  insert into order_events (order_id, type, source, detail)
  values (p_order, 'refund_' || p_status, p_source, jsonb_build_object(
    'refund_id', p_refund_id, 'amount_paise', p_amount_paise, 'refunded_total_paise', v_refunded));
  return 'ok';
end $$;

-- ── Fulfilment transitions: New → Packed → Shipped → Delivered ───────────────
-- Returns: 'ok' | 'not_paid' | 'invalid_transition' | 'tracking_required' | 'not_found'
create or replace function advance_fulfilment(p_order uuid, p_to fulfilment_status, p_courier text, p_tracking text, p_actor text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.payment_status <> 'paid' then return 'not_paid'; end if;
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
    tracking_no  = case when p_to = 'shipped'   then trim(p_tracking) else tracking_no end
  where id = o.id;

  insert into order_events (order_id, type, source, actor, detail)
  values (o.id, p_to::text, 'admin', p_actor,
    case when p_to = 'shipped' then jsonb_build_object('courier', trim(p_courier), 'tracking_no', trim(p_tracking)) else '{}'::jsonb end);
  return 'ok';
end $$;

-- ── Post-payment lease (verify + webhook may both try at once) ───────────────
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
     and payment_status in ('paid', 'refunded', 'partially_refunded')
     and (post_payment_lock_until is null or post_payment_lock_until < now())
  returning id into v_id;
  return v_id is not null;
end $$;

-- ── Rate limiting (fixed window) ─────────────────────────────────────────────
-- Returns true when the request is allowed.
create or replace function hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into rate_limits as r (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  return v_hits <= p_limit;
end $$;

-- ── Webhook events: claim for processing (skip only if already processed) ────
-- Returns true if the caller should process the event now.
create or replace function begin_webhook_event(p_event_id text, p_type text, p_order_ref text, p_payment_ref text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_processed timestamptz;
begin
  insert into webhook_events (event_id, event_type, order_ref, payment_ref, attempts)
  values (p_event_id, p_type, p_order_ref, p_payment_ref, 1)
  on conflict (event_id) do update set attempts = webhook_events.attempts + 1
  returning processed_at into v_processed;
  return v_processed is null;
end $$;

create or replace function finish_webhook_event(p_event_id text, p_error text)
returns void
language sql security definer set search_path = public as $$
  update webhook_events
     set processed_at = case when p_error is null then now() else null end,
         last_error = p_error
   where event_id = p_event_id;
$$;

-- Housekeeping (cron)
create or replace function purge_rate_limits(p_older_than_hours integer default 24)
returns integer
language sql security definer set search_path = public as $$
  with d as (delete from rate_limits where window_start < now() - make_interval(hours => p_older_than_hours) returning 1)
  select count(*)::integer from d;
$$;

-- Only the service role may run these.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ── Private storage for invoice PDFs ─────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 2097152, array['application/pdf'])
on conflict (id) do nothing;
