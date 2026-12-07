-- Grocery v1 (docs: GROCERY-SPEC.md). Paste into the Supabase SQL editor. Safe to re-run.

-- 1. Pantry items carry portions (how many meals they cover).
alter table public.pantry add column if not exists category text not null default 'other'
  check (category in ('staple', 'protein', 'veg_fruit', 'dairy', 'other'));
alter table public.pantry add column if not exists portions_total numeric(8, 2);
alter table public.pantry add column if not exists portions_left numeric(8, 2);
alter table public.pantry add column if not exists perishable boolean not null default false;
alter table public.pantry add column if not exists best_before date;
alter table public.pantry add column if not exists finished_at timestamptz;

-- 2. One row per "Used" tap, so the app can learn real consumption later.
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

-- 3. Meals per day on the profile.
alter table public.profiles add column if not exists meals_per_day int not null default 3
  check (meals_per_day between 1 and 6);

-- 4. Built-in cheap meals. Everyone signed in can read. Nobody writes from the app.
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
