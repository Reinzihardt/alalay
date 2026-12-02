-- Alalay: schema, indexes, RLS, and atomic QR confirmation.

create table public.stores (
  id              uuid primary key default gen_random_uuid(),
  owner_name      text not null,
  store_name      text not null,
  branch_name     text not null default 'Cebu City Branch',
  pin             text not null default '1234' check (pin ~ '^[0-9]{4}$'),
  categories      jsonb not null default '[]'::jsonb check (jsonb_typeof(categories) = 'array'),
  pinned_item_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(pinned_item_ids) = 'array'),
  custom_items    jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_items) = 'array'),
  metadata        jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  updated_at      timestamptz not null default now()
);

create table public.catalog_items (
  id            text primary key,
  name          text not null,
  category      text not null check (category in (
    'Beverages', 'Instant & canned', 'Staples', 'Snacks', 'Candies',
    'Personal care', 'Household', 'Load & services', 'Others')),
  default_price numeric(10,2) not null check (default_price >= 0)
);

create table public.sales (
  id             uuid primary key default gen_random_uuid(),
  store_id       uuid not null references public.stores (id) on delete cascade,
  item_name      text not null,
  category       text not null,
  amount         numeric(10,2) not null check (amount > 0),
  quantity       int not null check (quantity > 0),
  payment_method text not null check (payment_method in ('Cash', 'E-wallet')),
  metadata       jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at     timestamptz not null default now()
);
create index sales_store_created_idx on public.sales (store_id, created_at desc);

create table public.qr_passes (
  token            text primary key check (token ~ '^[A-HJ-NP-Z2-9]{6}$'),
  store_id         uuid not null references public.stores (id) on delete cascade,
  period_label     text not null check (period_label in ('Today', 'Last 7 days')),
  shared_fields    jsonb not null default '{}'::jsonb check (jsonb_typeof(shared_fields) = 'object'),
  summary_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(summary_snapshot) = 'object'),
  status           text not null default 'pending' check (status in ('pending', 'confirmed', 'expired')),
  branch_name      text not null,
  purpose          text,
  expires_at       timestamptz not null default now() + interval '5 minutes',
  confirmed_at     timestamptz,
  metadata         jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at       timestamptz not null default now(),
  check ((status = 'confirmed') = (confirmed_at is not null))
);
create index qr_passes_store_created_idx on public.qr_passes (store_id, created_at desc);

create table public.submissions (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete cascade,
  token            text not null,
  branch_name      text not null,
  purpose          text,
  summary_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(summary_snapshot) = 'object'),
  metadata         jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  confirmed_at     timestamptz not null default now()
);
create index submissions_store_confirmed_idx on public.submissions (store_id, confirmed_at desc);
create unique index submissions_token_key on public.submissions (token);

-- RLS: service_role full access; anon/authenticated read the demo store only.
alter table public.stores        enable row level security;
alter table public.catalog_items enable row level security;
alter table public.sales         enable row level security;
alter table public.qr_passes     enable row level security;
alter table public.submissions   enable row level security;

create policy "service_role all" on public.stores        for all to service_role using (true) with check (true);
create policy "service_role all" on public.catalog_items for all to service_role using (true) with check (true);
create policy "service_role all" on public.sales         for all to service_role using (true) with check (true);
create policy "service_role all" on public.qr_passes     for all to service_role using (true) with check (true);
create policy "service_role all" on public.submissions   for all to service_role using (true) with check (true);

create policy "demo read" on public.stores        for select to anon, authenticated using (id = '00000000-0000-0000-0000-000000000001');
create policy "demo read" on public.catalog_items for select to anon, authenticated using (true);
create policy "demo read" on public.sales         for select to anon, authenticated using (store_id = '00000000-0000-0000-0000-000000000001');
create policy "demo read" on public.qr_passes     for select to anon, authenticated using (store_id = '00000000-0000-0000-0000-000000000001');
create policy "demo read" on public.submissions   for select to anon, authenticated using (store_id = '00000000-0000-0000-0000-000000000001');

-- Atomic confirmation. Returns {code: 200|404|409|410, pass?, submission?}.
-- Row lock + single transaction guarantee exactly one winner per token.
create or replace function public.confirm_qr_pass(
  p_token text,
  p_branch_name text default null,
  p_purpose text default null,
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  p public.qr_passes;
  s public.submissions;
begin
  select * into p from public.qr_passes where token = upper(p_token) for update;
  if not found then
    return jsonb_build_object('code', 404);
  end if;
  if p.status = 'confirmed' then
    return jsonb_build_object('code', 409);
  end if;
  if p.status = 'expired' or p.expires_at <= now() then
    update public.qr_passes set status = 'expired' where token = p.token and status <> 'expired';
    return jsonb_build_object('code', 410);
  end if;

  update public.qr_passes
     set status = 'confirmed',
         confirmed_at = now(),
         branch_name = coalesce(nullif(p_branch_name, ''), branch_name),
         purpose = coalesce(nullif(p_purpose, ''), purpose),
         metadata = metadata || coalesce(p_metadata, '{}'::jsonb)
   where token = p.token
   returning * into p;

  insert into public.submissions (store_id, token, branch_name, purpose, summary_snapshot, metadata, confirmed_at)
  values (p.store_id, p.token, p.branch_name, p.purpose, p.summary_snapshot, coalesce(p_metadata, '{}'::jsonb), p.confirmed_at)
  returning * into s;

  return jsonb_build_object('code', 200, 'pass', to_jsonb(p), 'submission', to_jsonb(s));
end;
$$;

revoke execute on function public.confirm_qr_pass(text, text, text, jsonb) from public, anon, authenticated;
grant  execute on function public.confirm_qr_pass(text, text, text, jsonb) to service_role;
