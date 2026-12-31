-- 046: one more answer on the beta sign-up form (Jim 2026-12-31): "what kind of roads do you most like to drive"
-- (city streets, suburbs and small towns, mountain roads and hill climbs, winding country roads, scenic nature and coast).
-- Paste into the Supabase SQL Editor and run once, after 045_beta_signup_circuits_rallies.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names this column is refused.

alter table public.beta_signups
  add column if not exists road_types text[] not null default '{}';

alter table public.beta_signups drop constraint if exists beta_signups_road_types_check;
alter table public.beta_signups add constraint beta_signups_road_types_check
  check (road_types <@ array['city', 'suburbs', 'mountain', 'winding', 'scenic']);

grant insert (road_types) on public.beta_signups to authenticated;
