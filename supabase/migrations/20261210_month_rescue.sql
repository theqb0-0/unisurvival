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
