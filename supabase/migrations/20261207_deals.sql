-- Partner deals. Shown only in context (Food, Shop mode), always labelled "Partner", never in the hero.
-- Rows are added by Outlast staff in the Supabase dashboard. Users can read active deals; nobody writes from the app.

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
