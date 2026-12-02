-- Alalay demo seed. Idempotent: safe to run repeatedly.
-- Also used by POST /api/demo/reset (single transaction via this function).

create or replace function public.reset_demo_store() returns void
language plpgsql
set search_path = ''
as $$
declare
  sid constant uuid := '00000000-0000-0000-0000-000000000001';
  day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
  d int;
  day_ts timestamptz;
  dow int;
  trend int;
  v int;
  sub1_at timestamptz := day0 - interval '21 days' + interval '11 hours 15 minutes';
  sub2_at timestamptz := day0 - interval '9 days' + interval '14 hours 30 minutes';
begin
  delete from public.submissions where store_id = sid;
  delete from public.qr_passes   where store_id = sid;
  delete from public.sales       where store_id = sid;

  insert into public.stores (id, owner_name, store_name, branch_name, pin, categories, pinned_item_ids, custom_items, metadata, updated_at)
  values (
    sid, 'Maria Santos', 'Maria''s Sari-Sari Store', 'Cebu City Branch', '1234',
    '["Beverages","Instant & canned","Staples","Snacks","Personal care","Load & services"]'::jsonb,
    '["coke-mismo","pancit-canton","rice-1kg","egg","piattos","load-20"]'::jsonb,
    '[]'::jsonb, '{}'::jsonb, now()
  )
  on conflict (id) do update set
    owner_name = excluded.owner_name, store_name = excluded.store_name, branch_name = excluded.branch_name,
    pin = excluded.pin, categories = excluded.categories, pinned_item_ids = excluded.pinned_item_ids,
    custom_items = excluded.custom_items, metadata = excluded.metadata, updated_at = now();

  insert into public.catalog_items (id, name, category, default_price) values
    ('coke-mismo',     'Coke Mismo',                'Beverages',        20),
    ('c2-green-tea',   'C2 Green Tea',              'Beverages',        25),
    ('bottled-water',  'Bottled Water',             'Beverages',        15),
    ('pancit-canton',  'Lucky Me Pancit Canton',    'Instant & canned', 18),
    ('beef-noodles',   'Lucky Me Beef Noodles',     'Instant & canned', 15),
    ('corned-beef',    'Argentina Corned Beef',     'Instant & canned', 38),
    ('rice-1kg',       'Rice (1 kg)',               'Staples',          55),
    ('cooking-oil',    'Cooking Oil (1/4 L)',       'Staples',          35),
    ('egg',            'Egg',                       'Staples',          10),
    ('piattos',        'Piattos',                   'Snacks',           20),
    ('chippy',         'Chippy',                    'Snacks',           15),
    ('skyflakes',      'Skyflakes',                 'Snacks',           10),
    ('maxx-candy',     'Maxx Candy',                'Candies',           1),
    ('choc-nut',       'Choc-Nut',                  'Candies',           3),
    ('pastillas',      'Pastillas',                 'Candies',           5),
    ('safeguard-soap', 'Safeguard Soap',            'Personal care',    38),
    ('shampoo-sachet', 'Shampoo Sachet',            'Personal care',     9),
    ('toothpaste',     'Toothpaste (small)',        'Personal care',    30),
    ('surf-sachet',    'Surf Powder Sachet',        'Household',        12),
    ('joy-sachet',     'Joy Dishwashing Sachet',    'Household',        10),
    ('matches',        'Matches',                   'Household',         5),
    ('load-10',        'Load ₱10',                  'Load & services',  10),
    ('load-20',        'Load ₱20',                  'Load & services',  20),
    ('load-50',        'Load ₱50',                  'Load & services',  50),
    ('ice-bag',        'Ice Bag',                   'Others',            5),
    ('plastic-bag',    'Plastic Bag',               'Others',            2),
    ('ballpen',        'Ballpen',                   'Others',           10)
  on conflict (id) do update set
    name = excluded.name, category = excluded.category, default_price = excluded.default_price;

  -- 29 historical days (d = 29 down to 1) of realistic sari-sari sales (₱1,150–₱2,350/day)
  for d in reverse 29..1 loop
    day_ts := day0 - make_interval(days => d);
    dow := extract(dow from (day_ts at time zone 'Asia/Manila'))::int;
    trend := case when d <= 7 then 2 when d <= 15 then 1 else 0 end;
    v := (d * 7 + 3) % 3;

    insert into public.sales (store_id, item_name, category, amount, quantity, payment_method, metadata, created_at)
    select sid, r.item, r.cat, (r.qty * r.unit)::numeric(10,2), r.qty, r.pay, r.meta, day_ts + make_interval(hours => r.h, mins => r.m)
    from (values
      ('Bear Brand Swak',         'Beverages',        6 + v + (case when dow in (0, 6) then 3 else 0 end),                                      12, 'Cash',     '{}'::jsonb,                  7,  35),
      ('Rice (1 kg)',             'Staples',          4 + (case when dow in (0, 6) then 2 when dow = 5 then 1 else 0 end) + (case when trend = 2 then 1 else 0 end), 55, 'Cash', '{}'::jsonb, 8, 20),
      ('Egg',                     'Staples',          10 + v * 2 + (case when dow in (0, 6) then 5 else 0 end),                                 10, 'Cash',     '{}'::jsonb,                  9,   5),
      ('Lucky Me Pancit Canton',  'Instant & canned', 5 + v + (case when dow in (0, 6) then 3 else 0 end),                                      18, 'Cash',     '{}'::jsonb,                  9,  50),
      ('Load ₱50',                'Load & services',  3 + (case when dow in (0, 6) then 2 when dow = 5 then 1 else 0 end) + (case when d % 2 = 0 then 1 else 0 end), 50, 'E-wallet', '{"channel":"GCash"}'::jsonb, 10, 40),
      ('Coke Mismo',              'Beverages',        5 + v + (case when dow in (0, 6) then 3 when dow = 5 then 1 else 0 end),                  20, 'Cash',     '{}'::jsonb,                 11,  30),
      ('Shampoo Sachet',          'Personal care',    8 + v * 2 + (case when dow in (0, 6) then 4 else 0 end),                                  9,  'Cash',     '{}'::jsonb,                 12,  45),
      ('Cooking Oil (1/4 L)',     'Staples',          3 + (case when dow in (0, 6) then 2 else 0 end) + (case when trend >= 1 then 1 else 0 end), 35, 'E-wallet', '{"channel":"Maya"}'::jsonb, 13, 55),
      ('Argentina Corned Beef',   'Instant & canned', 3 + (case when dow in (0, 6) then 2 when dow = 5 then 1 else 0 end),                      38, 'Cash',     '{}'::jsonb,                 15,  10),
      ('Load ₱20',                'Load & services',  5 + v + (case when dow in (0, 6) then 2 else 0 end),                                      20, 'E-wallet', '{"channel":"GCash"}'::jsonb,16,  35),
      (case when d % 2 = 1 then 'Surf Powder Sachet' else 'Piattos' end,
       case when d % 2 = 1 then 'Household' else 'Snacks' end,
       case when d % 2 = 1 then 6 + v + (case when dow in (0, 6) then 2 else 0 end) else 4 + v + (case when dow in (0, 6) then 2 else 0 end) end,
       case when d % 2 = 1 then 12 else 20 end,
       'Cash', '{}'::jsonb, 17, 40)
    ) as r(item, cat, qty, unit, pay, meta, h, m);
  end loop;

  -- 12 sales today: Cash 1,010.00 + E-wallet 475.00 = 1,485.00
  insert into public.sales (store_id, item_name, category, amount, quantity, payment_method, created_at)
  select sid, v.item, v.cat, v.amount, v.qty, v.pay, day0 + make_interval(hours => v.h, mins => v.m)
  from (values
    ('Coke Mismo',             'Beverages',        40,  2,  'Cash',     8,  5),
    ('Lucky Me Pancit Canton', 'Instant & canned', 90,  5,  'Cash',     8, 30),
    ('Piattos',                'Snacks',           60,  3,  'Cash',     9, 10),
    ('Safeguard Soap',         'Personal care',    76,  2,  'Cash',     9, 45),
    ('Egg',                    'Staples',          100, 10, 'Cash',    10, 15),
    ('Rice (1 kg)',            'Staples',          220, 4,  'Cash',    10, 50),
    ('Load ₱50',               'Load & services',  200, 4,  'E-wallet',11, 20),
    ('Surf Powder Sachet',     'Household',        84,  7,  'Cash',    12,  0),
    ('Load ₱20',               'Load & services',  100, 5,  'E-wallet',12, 40),
    ('C2 Green Tea',           'Beverages',        150, 6,  'Cash',    13, 15),
    ('Cooking Oil (1/4 L)',    'Staples',          175, 5,  'E-wallet',14,  0),
    ('Argentina Corned Beef',  'Instant & canned', 190, 5,  'Cash',    14, 30)
  ) as v(item, cat, amount, qty, pay, h, m);

  -- 2 prior verified Cebuana Lhuillier branch visits over the past 30 days
  insert into public.qr_passes (
    token, store_id, period_label, shared_fields, summary_snapshot, status, branch_name, purpose, expires_at, confirmed_at, metadata, created_at
  ) values
    (
      'CLV23A',
      sid,
      'Last 7 days',
      '{"store_name":true,"owner_name":true,"total_sales":true,"payment_split":true,"transaction_count":true,"top_items":true,"share_analytics":false,"share_rewards_info":false}'::jsonb,
      '{"period_label":"Last 7 days","store_name":"Maria''s Sari-Sari Store","owner_name":"Maria Santos","total_sales":10240,"cash_total":7168,"ewallet_total":3072,"transaction_count":77,"top_items":[{"item_name":"Egg","quantity":84},{"item_name":"Shampoo Sachet","quantity":68},{"item_name":"Bear Brand Swak","quantity":54}]}'::jsonb,
      'confirmed',
      'Cebu City Branch',
      'remittance',
      sub1_at + interval '3 minutes',
      sub1_at,
      '{"seeded":true,"verified_by":"CL Branch Staff"}'::jsonb,
      sub1_at - interval '2 minutes'
    ),
    (
      'CLV87K',
      sid,
      'Last 7 days',
      '{"store_name":true,"owner_name":true,"total_sales":true,"payment_split":true,"transaction_count":true,"top_items":true,"share_analytics":false,"share_rewards_info":false}'::jsonb,
      '{"period_label":"Last 7 days","store_name":"Maria''s Sari-Sari Store","owner_name":"Maria Santos","total_sales":11185,"cash_total":7830,"ewallet_total":3355,"transaction_count":77,"top_items":[{"item_name":"Egg","quantity":86},{"item_name":"Shampoo Sachet","quantity":70},{"item_name":"Load ₱20","quantity":48}]}'::jsonb,
      'confirmed',
      'Cebu City Branch',
      'loan_inquiry',
      sub2_at + interval '3 minutes',
      sub2_at,
      '{"seeded":true,"verified_by":"CL Branch Staff"}'::jsonb,
      sub2_at - interval '2 minutes'
    );

  insert into public.submissions (store_id, token, branch_name, purpose, summary_snapshot, metadata, confirmed_at)
  values
    (
      sid,
      'CLV23A',
      'Cebu City Branch',
      'remittance',
      '{"period_label":"Last 7 days","store_name":"Maria''s Sari-Sari Store","owner_name":"Maria Santos","total_sales":10240,"cash_total":7168,"ewallet_total":3072,"transaction_count":77,"top_items":[{"item_name":"Egg","quantity":84},{"item_name":"Shampoo Sachet","quantity":68},{"item_name":"Bear Brand Swak","quantity":54}]}'::jsonb,
      '{"seeded":true,"verified_by":"CL Branch Staff"}'::jsonb,
      sub1_at
    ),
    (
      sid,
      'CLV87K',
      'Cebu City Branch',
      'loan_inquiry',
      '{"period_label":"Last 7 days","store_name":"Maria''s Sari-Sari Store","owner_name":"Maria Santos","total_sales":11185,"cash_total":7830,"ewallet_total":3355,"transaction_count":77,"top_items":[{"item_name":"Egg","quantity":86},{"item_name":"Shampoo Sachet","quantity":70},{"item_name":"Load ₱20","quantity":48}]}'::jsonb,
      '{"seeded":true,"verified_by":"CL Branch Staff"}'::jsonb,
      sub2_at
    );
end;
$$;

revoke execute on function public.reset_demo_store() from public, anon, authenticated;
grant  execute on function public.reset_demo_store() to service_role;

select public.reset_demo_store();
