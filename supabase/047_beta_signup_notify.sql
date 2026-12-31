-- 047: a push to Jim's phone for every new beta sign-up (Jim 2026-12-31), through ntfy.sh (free, no account).
-- The push says only "New beta sign-up": no name, no email, nothing from the form.
--
-- THIS FILE IS THE TEMPLATE. The ntfy topic works like a password (anyone who knows it can read the pushes and send
-- fake ones), and this repository is public, so the real topic is NOT in here. Run the copy that has it filled in:
-- supabase/047_beta_signup_notify.local.sql (kept out of git by .gitignore).
-- Paste that copy into the Supabase SQL Editor and run once. Running it again is harmless.
-- To stop the pushes: drop trigger beta_signup_notify on public.beta_signups;

create extension if not exists pg_net;

create or replace function public.notify_beta_signup() returns trigger
language plpgsql security definer set search_path = public, net as $$
begin
  perform net.http_post(
    url := 'https://ntfy.sh',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object(
      'topic', 'PUT-THE-TOPIC-HERE',
      'title', 'Smoother Roads',
      'message', 'New beta sign-up',
      'click', 'https://olivajames110.github.io/smoother-roads/beta-requests'
    )
  );
  return new;
exception when others then
  return new; -- a push that fails must never stop a sign-up
end $$;

revoke all on function public.notify_beta_signup() from public, anon, authenticated;

drop trigger if exists beta_signup_notify on public.beta_signups;
create trigger beta_signup_notify after insert on public.beta_signups
  for each row execute function public.notify_beta_signup();
