-- WhatsApp cart reminders (docs/whatsapp.md). A shopper who types their WhatsApp number in the cart
-- and agrees gets ONE reminder about that cart, an hour or more later, unless they have ordered by then.
-- Same security model as the first migration: RLS on, no policies, no grants to anon/authenticated.
-- Rows are deleted 30 days after the cart was last saved (routes/cron/maintenance.ts).

create table cart_leads (
  id            uuid primary key default gen_random_uuid(),
  -- 10-digit Indian mobile, one row per number (their latest cart)
  mobile        text not null unique check (mobile ~ '^[6-9][0-9]{9}$'),
  qty           integer not null check (qty between 1 and 99),
  -- Proof of consent (DPDP Act): when, and the exact words they agreed to
  consent_at    timestamptz not null,
  consent_text  text not null,
  -- Lets the browser that saved the cart withdraw it ("Don't remind me")
  token         text not null,
  -- waiting → reminded | ordered | failed | opted_out
  status        text not null default 'waiting' check (status in ('waiting', 'reminded', 'ordered', 'failed', 'opted_out')),
  reminded_at   timestamptz,
  last_error    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index cart_leads_due_idx on cart_leads (updated_at) where status = 'waiting';

alter table cart_leads enable row level security;
revoke all on cart_leads from anon, authenticated;
grant all on cart_leads to service_role;

-- ── Save (or refresh) a cart ─────────────────────────────────────────────────
-- At most one reminder per number per 7 days, and never again after they stopped marketing messages.
-- Returns the token for "Don't remind me".
create or replace function save_cart_lead(p_mobile text, p_qty integer, p_consent_text text, p_token text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_token text;
begin
  insert into cart_leads (mobile, qty, consent_at, consent_text, token)
  values (p_mobile, p_qty, now(), p_consent_text, p_token)
  on conflict (mobile) do update set
    qty          = excluded.qty,
    consent_at   = excluded.consent_at,
    consent_text = excluded.consent_text,
    token        = excluded.token,
    updated_at   = now(),
    last_error   = null,
    status = case
      when cart_leads.status = 'opted_out' then 'opted_out'
      when cart_leads.reminded_at is not null and cart_leads.reminded_at > now() - interval '7 days' then cart_leads.status
      else 'waiting'
    end
  returning token into v_token;
  return v_token;
end $$;

revoke all on function save_cart_lead(text, integer, text, text) from public, anon, authenticated;
grant execute on function save_cart_lead(text, integer, text, text) to service_role;
