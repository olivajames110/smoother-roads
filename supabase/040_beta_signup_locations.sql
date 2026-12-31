-- 040: more answers on the beta sign-up form (Jim 2026-12-30): other vehicles they would like, the locations they expect
-- to explore (picked on a map, plus "places of my own" with a note), and the locations they wish for in the future.
-- Paste into the Supabase SQL Editor and run once, after 039_beta_signup_vehicles.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names these columns is refused.

alter table public.beta_signups
  add column if not exists vehicles_wish        text   not null default '',
  -- area ids as on the site (e.g. 'tokyo-japan'); 'own' = places of their own, described in locations_own
  add column if not exists locations_explore    text[] not null default '{}',
  add column if not exists locations_own        text   not null default '',
  add column if not exists locations_wish       text[] not null default '{}',
  add column if not exists locations_wish_other text   not null default '';

alter table public.beta_signups drop constraint if exists beta_signups_more_text_check;
alter table public.beta_signups add constraint beta_signups_more_text_check
  check (char_length(vehicles_wish) <= 500 and char_length(locations_own) <= 500 and char_length(locations_wish_other) <= 500);

alter table public.beta_signups drop constraint if exists beta_signups_locations_check;
alter table public.beta_signups add constraint beta_signups_locations_check
  check (cardinality(locations_explore) <= 200 and cardinality(locations_wish) <= 200
         and char_length(array_to_string(locations_explore, ',')) <= 6000
         and char_length(array_to_string(locations_wish, ',')) <= 6000);

grant insert (vehicles_wish, locations_explore, locations_own, locations_wish, locations_wish_other)
  on public.beta_signups to authenticated;
