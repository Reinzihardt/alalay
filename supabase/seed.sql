-- Alalay demo seed. Idempotent: safe to run repeatedly.
-- Also used by POST /api/demo/reset (single transaction via this function).

create or replace function public.reset_demo_store() returns void
language plpgsql
set search_path = ''
as $$
declare
  sid constant uuid := '00000000-0000-0000-0000-000000000001';
  day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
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
end;
$$;

revoke execute on function public.reset_demo_store() from public, anon, authenticated;
grant  execute on function public.reset_demo_store() to service_role;

select public.reset_demo_store();
