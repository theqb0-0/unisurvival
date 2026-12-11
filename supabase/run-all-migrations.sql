-- Outlast: all six migrations. Safe to run more than once.
-- 20261110_money_tasks

create table if not exists public.money_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  amount numeric(12, 2),
  due_date date not null,
  type text not null check (type in ('pay', 'save', 'plan')),
  status text not null default 'open' check (status in ('open', 'done')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists money_tasks_user_due_idx
  on public.money_tasks (user_id, due_date);

alter table public.money_tasks enable row level security;

drop policy if exists "Users read own money_tasks" on public.money_tasks;
create policy "Users read own money_tasks"
  on public.money_tasks for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own money_tasks" on public.money_tasks;
create policy "Users insert own money_tasks"
  on public.money_tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own money_tasks" on public.money_tasks;
create policy "Users update own money_tasks"
  on public.money_tasks for update
  using (auth.uid() = user_id);

drop policy if exists "Users delete own money_tasks" on public.money_tasks;
create policy "Users delete own money_tasks"
  on public.money_tasks for delete
  using (auth.uid() = user_id);


-- 20261119_shopping_pantry_rls

alter table public.shopping_list enable row level security;
alter table public.pantry enable row level security;

drop policy if exists "Users read own shopping_list" on public.shopping_list;
drop policy if exists "Users insert own shopping_list" on public.shopping_list;
drop policy if exists "Users update own shopping_list" on public.shopping_list;
drop policy if exists "Users delete own shopping_list" on public.shopping_list;

create policy "Users read own shopping_list"
  on public.shopping_list for select
  using (auth.uid() = user_id);

create policy "Users insert own shopping_list"
  on public.shopping_list for insert
  with check (auth.uid() = user_id);

create policy "Users update own shopping_list"
  on public.shopping_list for update
  using (auth.uid() = user_id);

create policy "Users delete own shopping_list"
  on public.shopping_list for delete
  using (auth.uid() = user_id);

drop policy if exists "Users read own pantry" on public.pantry;
drop policy if exists "Users insert own pantry" on public.pantry;
drop policy if exists "Users update own pantry" on public.pantry;
drop policy if exists "Users delete own pantry" on public.pantry;

create policy "Users read own pantry"
  on public.pantry for select
  using (auth.uid() = user_id);

create policy "Users insert own pantry"
  on public.pantry for insert
  with check (auth.uid() = user_id);

create policy "Users update own pantry"
  on public.pantry for update
  using (auth.uid() = user_id);

create policy "Users delete own pantry"
  on public.pantry for delete
  using (auth.uid() = user_id);

-- 20261120_ai_usage

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count int not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

drop policy if exists "Users read own ai_usage" on public.ai_usage;

create policy "Users read own ai_usage"
  on public.ai_usage for select
  using (auth.uid() = user_id);

-- 20261207_debit_orders

create table if not exists public.debit_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  amount numeric(12, 2) not null check (amount > 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  category text not null default 'Other',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists debit_orders_user_idx on public.debit_orders (user_id);

alter table public.debit_orders enable row level security;

drop policy if exists "Users read own debit_orders" on public.debit_orders;
create policy "Users read own debit_orders"
  on public.debit_orders for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own debit_orders" on public.debit_orders;
create policy "Users insert own debit_orders"
  on public.debit_orders for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own debit_orders" on public.debit_orders;
create policy "Users update own debit_orders"
  on public.debit_orders for update
  using (auth.uid() = user_id);

drop policy if exists "Users delete own debit_orders" on public.debit_orders;
create policy "Users delete own debit_orders"
  on public.debit_orders for delete
  using (auth.uid() = user_id);


-- 20261207_grocery_v1

alter table public.pantry add column if not exists category text not null default 'other'
  check (category in ('staple', 'protein', 'veg_fruit', 'dairy', 'other'));
alter table public.pantry add column if not exists portions_total numeric(8, 2);
alter table public.pantry add column if not exists portions_left numeric(8, 2);
alter table public.pantry add column if not exists perishable boolean not null default false;
alter table public.pantry add column if not exists best_before date;
alter table public.pantry add column if not exists finished_at timestamptz;

create table if not exists public.pantry_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pantry_item_id uuid references public.pantry (id) on delete set null,
  portions_used numeric(8, 2) not null check (portions_used > 0),
  created_at timestamptz not null default now()
);
create index if not exists pantry_usage_user_idx on public.pantry_usage (user_id, created_at);
alter table public.pantry_usage enable row level security;
drop policy if exists "Users read own pantry_usage" on public.pantry_usage;
drop policy if exists "Users insert own pantry_usage" on public.pantry_usage;
create policy "Users read own pantry_usage" on public.pantry_usage for select using (auth.uid() = user_id);
create policy "Users insert own pantry_usage" on public.pantry_usage for insert with check (auth.uid() = user_id);

alter table public.profiles add column if not exists meals_per_day int not null default 3
  check (meals_per_day between 1 and 6);

create table if not exists public.meal_ideas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slot text not null check (slot in ('breakfast', 'lunch', 'dinner', 'any')),
  needs jsonb not null,
  est_cost numeric(8, 2),
  steps text
);
alter table public.meal_ideas enable row level security;
drop policy if exists "Signed-in users read meal_ideas" on public.meal_ideas;
create policy "Signed-in users read meal_ideas" on public.meal_ideas for select using (auth.role() = 'authenticated');

insert into public.meal_ideas (name, slot, needs, est_cost, steps) values
  ('Soft porridge', 'breakfast', '[{"category":"staple","portions":1},{"category":"dairy","portions":0.5}]', 6, 'Mielie meal in boiling water, stir 10 min, add milk and sugar.'),
  ('Oats and banana', 'breakfast', '[{"item":"oats","portions":1},{"category":"veg_fruit","portions":0.5}]', 8, 'Cook oats in water or milk 5 min, slice a banana on top.'),
  ('Eggs on toast', 'breakfast', '[{"item":"bread","portions":1},{"item":"eggs","portions":1}]', 10, 'Fry or scramble two eggs, serve on toast.'),
  ('Peanut butter sandwich', 'any', '[{"item":"bread","portions":1},{"item":"peanut butter","portions":0.5}]', 6, 'Two slices, thick spread.'),
  ('Pap and beans', 'dinner', '[{"category":"staple","portions":1},{"item":"beans","portions":1}]', 12, 'Stiff pap, heat baked beans with onion and curry powder.'),
  ('Rice and eggs', 'dinner', '[{"item":"rice","portions":1},{"item":"eggs","portions":1}]', 12, 'Boil rice, fry eggs with onion and tomato, mix through.'),
  ('Two-minute noodles and egg', 'lunch', '[{"item":"noodles","portions":1},{"item":"eggs","portions":0.5}]', 9, 'Cook noodles, crack an egg in for the last minute.'),
  ('Samp and beans', 'dinner', '[{"item":"samp","portions":1},{"item":"beans","portions":1}]', 14, 'Soak overnight, simmer 2 hours with beans, salt and stock.'),
  ('Mince and rice', 'dinner', '[{"item":"rice","portions":1},{"item":"mince","portions":1}]', 25, 'Brown mince with onion and tomato, serve on rice.'),
  ('Cabbage and potato', 'dinner', '[{"item":"cabbage","portions":1},{"item":"potato","portions":1}]', 12, 'Fry onion, add cubed potato and shredded cabbage, steam 15 min.'),
  ('Pilchards and pap', 'dinner', '[{"category":"staple","portions":1},{"item":"pilchards","portions":1}]', 18, 'Heat pilchards in tomato sauce with onion and chilli, serve on pap.'),
  ('Chakalaka and bread', 'lunch', '[{"item":"bread","portions":1},{"item":"chakalaka","portions":1}]', 14, 'Warm a tin of chakalaka, serve with bread.'),
  ('Pasta and tuna', 'dinner', '[{"item":"pasta","portions":1},{"item":"tuna","portions":1}]', 20, 'Boil pasta, mix in tuna, tomato and a little oil.'),
  ('Chicken livers and pap', 'dinner', '[{"category":"staple","portions":1},{"item":"chicken livers","portions":1}]', 20, 'Fry livers with onion and peri-peri, serve on pap.'),
  ('Vetkoek and mince', 'any', '[{"item":"flour","portions":1},{"item":"mince","portions":1}]', 22, 'Fry dough balls, fill with curried mince.'),
  ('Egg fried rice', 'lunch', '[{"item":"rice","portions":1},{"item":"eggs","portions":0.5},{"category":"veg_fruit","portions":0.5}]', 14, 'Fry day-old rice with egg and any veg.'),
  ('Beans on toast', 'lunch', '[{"item":"bread","portions":1},{"item":"beans","portions":1}]', 10, 'Heat beans, pile onto toast.'),
  ('Mabele porridge', 'breakfast', '[{"item":"mabele","portions":1},{"category":"dairy","portions":0.5}]', 7, 'Cook sorghum meal 15 min, add milk and sugar.'),
  ('Rice and lentil curry', 'dinner', '[{"item":"rice","portions":1},{"item":"lentils","portions":1}]', 13, 'Simmer lentils with onion, curry powder and tomato, serve on rice.'),
  ('Spinach and pap', 'dinner', '[{"category":"staple","portions":1},{"item":"spinach","portions":1}]', 10, 'Fry onion and chopped spinach, serve with pap.')
on conflict (name) do nothing;


-- 20261207_deals

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  partner text not null,
  title text not null,
  body text,
  placement text not null check (placement in ('food', 'shopping', 'money', 'data')),
  url text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists deals_placement_idx on public.deals (placement, active);

alter table public.deals enable row level security;
drop policy if exists "Signed-in users read active deals" on public.deals;
create policy "Signed-in users read active deals"
  on public.deals for select
  using (auth.role() = 'authenticated' and active and starts_at <= now() and (ends_at is null or ends_at > now()));
-- Outlast: payday that follows real life, food money, catered students, data coach.
-- Safe to run more than once.

-- When the money actually landed (starts the month), and when a late allowance is now expected.
alter table public.profiles add column if not exists cycle_start date;
alter table public.profiles add column if not exists late_until date;
-- Money set aside for food each month (optional) and whether the person cooks for themselves.
alter table public.profiles add column if not exists food_budget numeric(10, 2);
alter table public.profiles add column if not exists cooks boolean not null default true;

-- Data coach: how much data a purchase bought, in MB (optional).
alter table public.transactions add column if not exists data_mb int;
-- Flexible income: Outlast works without a payday.
-- income_type: 'payday' (money on a set day each month) or 'flexible' (irregular, or no income right now).
-- For flexible, profiles.allowance holds the money they had on profiles.cycle_start, and last_until is an optional
-- date the money has to last until.
alter table public.profiles add column if not exists income_type text not null default 'payday';
alter table public.profiles add column if not exists last_until date;
-- Allowance and payday become optional (someone may have no income right now).
alter table public.profiles alter column allowance drop not null;
alter table public.profiles alter column payday drop not null;
