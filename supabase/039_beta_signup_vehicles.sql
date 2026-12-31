-- 039: two more answers on the beta sign-up form (Jim 2026-12-30: "add multiselect of which vehicles are you most likely
-- going to use and top 3 no particular order that you are excited to try").
-- Paste into the Supabase SQL Editor and run once, after 038_beta_signups.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names these columns is refused.

alter table public.beta_signups
  add column if not exists vehicles_use text[] not null default '{}',
  add column if not exists vehicles_top text[] not null default '{}';

alter table public.beta_signups drop constraint if exists beta_signups_vehicles_use_check;
alter table public.beta_signups add constraint beta_signups_vehicles_use_check
  check (vehicles_use <@ array['sport-bike', 'roadster', 'rally-car', 'atv', 'atc', 'go-kart']);

-- at most 3, in no particular order
alter table public.beta_signups drop constraint if exists beta_signups_vehicles_top_check;
alter table public.beta_signups add constraint beta_signups_vehicles_top_check
  check (vehicles_top <@ array['sport-bike', 'roadster', 'rally-car', 'atv', 'atc', 'go-kart'] and cardinality(vehicles_top) <= 3);

grant insert (vehicles_use, vehicles_top) on public.beta_signups to authenticated;
