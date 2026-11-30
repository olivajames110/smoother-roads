-- 032: "Request smoothing" from the Street GPS Feedback tab (Street GPS v109 / 0.8.0).
-- A driver sends the spot the vehicle is on. Rows are private (admin reads them); the GPS writes only through the
-- function below, which enforces the limits. Run once in the Supabase SQL editor.

create table if not exists public.smoothing_reports (
  id          uuid primary key default gen_random_uuid(),
  lat         double precision not null check (lat between -90 and 90),
  lon         double precision not null check (lon between -180 and 180),
  note        text not null default '' check (char_length(note) <= 200),
  street      text not null default '' check (char_length(street) <= 80),
  place       text not null default '' check (char_length(place) <= 80),
  device      uuid not null,
  version     text not null default '' check (char_length(version) <= 12),
  status      text not null default 'new' check (status in ('new', 'planned', 'done', 'dismissed')),
  created_at  timestamptz not null default now()
);

create index if not exists smoothing_reports_device on public.smoothing_reports (device, created_at);
create index if not exists smoothing_reports_new on public.smoothing_reports (status, created_at);

alter table public.smoothing_reports enable row level security;
revoke all on public.smoothing_reports from anon, authenticated;
grant select, update, delete on public.smoothing_reports to authenticated;

drop policy if exists "admin reads smoothing reports" on public.smoothing_reports;
create policy "admin reads smoothing reports" on public.smoothing_reports
  for select to authenticated using (public.is_admin());
drop policy if exists "admin updates smoothing reports" on public.smoothing_reports;
create policy "admin updates smoothing reports" on public.smoothing_reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin removes smoothing reports" on public.smoothing_reports;
create policy "admin removes smoothing reports" on public.smoothing_reports
  for delete to authenticated using (public.is_admin());

create or replace function public.request_smoothing(
  p_lat double precision, p_lon double precision, p_note text default '', p_street text default '',
  p_place text default '', p_device uuid default null, p_version text default ''
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := left(btrim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]+|\s+', ' ', 'g')), 200);
  v_street text := left(btrim(regexp_replace(coalesce(p_street, ''), '[[:cntrl:]<>]+|\s+', ' ', 'g')), 80);
  v_place text := left(btrim(regexp_replace(coalesce(p_place, ''), '[[:cntrl:]<>]+|\s+', ' ', 'g')), 80);
  v_version text := left(btrim(coalesce(p_version, '')), 12);
begin
  if p_device is null then raise exception 'no device id' using errcode = 'P0001'; end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180
     or (abs(p_lat) < 0.001 and abs(p_lon) < 0.001) then
    raise exception 'position not accepted' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.smoothing_reports r where r.device = p_device and r.created_at > now() - interval '20 seconds') then
    raise exception 'too many requests, wait a moment' using errcode = 'P0001';
  end if;
  if (select count(*) from public.smoothing_reports r where r.device = p_device and r.created_at > now() - interval '1 day') >= 30 then
    raise exception 'daily limit reached, thank you' using errcode = 'P0001';
  end if;
  -- the same spot again from the same device (within about 30 m, last 7 days): keep one row, refresh its note
  update public.smoothing_reports r
     set note = case when v_note <> '' then v_note else r.note end, created_at = now()
   where r.device = p_device and r.created_at > now() - interval '7 days'
     and abs(r.lat - p_lat) < 0.00027 and abs(r.lon - p_lon) < 0.0004;
  if not found then
    insert into public.smoothing_reports (lat, lon, note, street, place, device, version)
    values (p_lat, p_lon, v_note, v_street, v_place, p_device, v_version);
  end if;
  return 'ok';
end;
$$;

revoke all on function public.request_smoothing(double precision, double precision, text, text, text, uuid, text) from public;
grant execute on function public.request_smoothing(double precision, double precision, text, text, text, uuid, text) to anon, authenticated;
