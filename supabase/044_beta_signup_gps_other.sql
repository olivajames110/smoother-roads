-- 044: "Other" on "what do you plan on using Street GPS for" (Jim 2026-12-30), with a text box when it is ticked.
-- One more allowed value ('gps-other') and one text column.
-- Paste into the Supabase SQL Editor and run once, after 043_beta_signup_gps_uses.sql. Running it again is harmless.
-- Until it is run, the site must NOT be deployed with the new form: a sign-up that names this column is refused.

alter table public.beta_signups
  add column if not exists gps_other text not null default '';

alter table public.beta_signups drop constraint if exists beta_signups_gps_other_check;
alter table public.beta_signups add constraint beta_signups_gps_other_check
  check (char_length(gps_other) <= 500);

alter table public.beta_signups drop constraint if exists beta_signups_activities_check;
alter table public.beta_signups add constraint beta_signups_activities_check
  check (activities <@ array['places', 'routes', 'hill-climbs', 'free-drive', 'own-places', 'own-routes', 'gps-nav', 'gps-other']);

grant insert (gps_other) on public.beta_signups to authenticated;
