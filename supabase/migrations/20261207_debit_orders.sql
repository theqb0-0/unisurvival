-- Debit orders and subscriptions: money that leaves on the same day every month.
-- Money tab lists them; Home takes the ones due before payday out of "safe to spend today".
-- Run in Supabase SQL editor if the table does not exist yet.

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

create policy "Users read own debit_orders"
  on public.debit_orders for select
  using (auth.uid() = user_id);

create policy "Users insert own debit_orders"
  on public.debit_orders for insert
  with check (auth.uid() = user_id);

create policy "Users update own debit_orders"
  on public.debit_orders for update
  using (auth.uid() = user_id);

create policy "Users delete own debit_orders"
  on public.debit_orders for delete
  using (auth.uid() = user_id);
