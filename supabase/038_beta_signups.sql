-- 038: beta sign-ups (the form at /smoother-roads/beta, Jim 2026-12-30: "a form (which will be a condensed version of
-- the survey) that when they submit, i will be notified and email them the zip of the beta").
-- A visitor can only ADD a row (after the invisible bot check that also guards votes and comments); nobody but the admin
-- can read, change or delete rows, so the email addresses never leave the database.
-- Paste into the Supabase SQL Editor and run once, after 002_comments.sql. Running it again is harmless.

create table if not exists public.beta_signups (
  id            uuid primary key default gen_random_uuid(),
  visitor       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  email         text not null check (char_length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  -- "How long have you used MSFS 2024?"
  sim_time      text not null default '' check (sim_time in ('', 'under-1-month', '1-6-months', 'over-6-months')),
  -- "What do you drive with?" (any of: wheel, controller, keyboard, stick)
  controls      text[] not null default '{}' check (controls <@ array['wheel', 'controller', 'keyboard', 'stick']),
  -- "Have you used Smoother Roads before?"
  used_before   text not null default '' check (used_before in ('', 'no', 'locations', 'locations-gps')),
  -- "How should the mod be offered?" one = one folder with locations, GPS and vehicles; three = three folders
  packaging     text not null default '' check (packaging in ('', 'one', 'three', 'no-preference')),
  packaging_why text not null default '' check (char_length(packaging_why) <= 500),
  -- "What are you most interested in?" (any of: locations, gps, vehicles)
  interests     text[] not null default '{}' check (interests <@ array['locations', 'gps', 'vehicles']),
  note          text not null default '' check (char_length(note) <= 1000),
  -- new = waiting for the beta; sent = the admin emailed the download
  status        text not null default 'new' check (status in ('new', 'sent')),
  created_at    timestamptz not null default now()
);

-- one sign-up per email address
create unique index if not exists beta_signups_email on public.beta_signups (lower(email));
create index if not exists beta_signups_visitor on public.beta_signups (visitor, created_at);
create index if not exists beta_signups_status on public.beta_signups (status, created_at);

alter table public.beta_signups enable row level security;

revoke all on public.beta_signups from anon, authenticated;
grant insert (name, email, sim_time, controls, used_before, packaging, packaging_why, interests, note)
  on public.beta_signups to authenticated;
grant select, delete on public.beta_signups to authenticated;
grant update (status) on public.beta_signups to authenticated;

drop policy if exists "sign up for the beta" on public.beta_signups;
create policy "sign up for the beta" on public.beta_signups
  for insert to authenticated with check (visitor = auth.uid());

drop policy if exists "admin reads beta signups" on public.beta_signups;
create policy "admin reads beta signups" on public.beta_signups
  for select to authenticated using (public.is_admin());

drop policy if exists "admin updates beta signups" on public.beta_signups;
create policy "admin updates beta signups" on public.beta_signups
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin removes beta signups" on public.beta_signups;
create policy "admin removes beta signups" on public.beta_signups
  for delete to authenticated using (public.is_admin());

-- Who, when and the status are set here, never by the visitor; text is tidied; 3 sign-ups a day per browser
create or replace function public.before_beta_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.visitor := auth.uid();
  new.status := 'new';
  new.created_at := now();
  new.name := left(btrim(regexp_replace(coalesce(new.name, ''), '[[:cntrl:]<>]+|\s+', ' ', 'g')), 60);
  new.email := lower(btrim(coalesce(new.email, '')));
  new.packaging_why := left(btrim(regexp_replace(coalesce(new.packaging_why, ''), '[[:cntrl:]<>]+', ' ', 'g')), 500);
  new.note := left(btrim(regexp_replace(coalesce(new.note, ''), '[[:cntrl:]<>]+', ' ', 'g')), 1000);
  if (select count(*) from public.beta_signups b where b.visitor = new.visitor and b.created_at > now() - interval '1 day') >= 3 then
    raise exception 'too many sign-ups from this browser today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists before_beta_signup_insert on public.beta_signups;
create trigger before_beta_signup_insert
  before insert on public.beta_signups
  for each row execute function public.before_beta_signup();
