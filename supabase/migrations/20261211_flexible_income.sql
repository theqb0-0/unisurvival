-- Flexible income: Outlast works without a payday.
-- income_type: 'payday' (money on a set day each month) or 'flexible' (irregular, or no income right now).
-- For flexible, profiles.allowance holds the money they had on profiles.cycle_start, and last_until is an optional
-- date the money has to last until.
alter table public.profiles add column if not exists income_type text not null default 'payday';
alter table public.profiles add column if not exists last_until date;
-- Allowance and payday become optional (someone may have no income right now).
alter table public.profiles alter column allowance drop not null;
alter table public.profiles alter column payday drop not null;
