-- 034: a smoothing request has a kind (Street GPS 0.8.0 / v111):
--   'road' = smooth this particular road (inside a covered area)
--   'area' = cover about one square mile around this spot (a place that is not covered yet)
-- Run once in the Supabase SQL editor, after 032 and 033.

alter table public.smoothing_reports add column if not exists kind text not null default 'road';
alter table public.smoothing_reports drop constraint if exists smoothing_reports_kind_check;
alter table public.smoothing_reports add constraint smoothing_reports_kind_check check (kind in ('road', 'area'));

-- the old 7-argument version goes, so a call without p_kind is not ambiguous
drop function if exists public.request_smoothing(double precision, double precision, text, text, text, uuid, text);

create or replace function public.request_smoothing(
  p_lat double precision, p_lon double precision, p_note text default '', p_street text default '',
  p_place text default '', p_device uuid default null, p_version text default '', p_kind text default 'road'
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
  v_kind text := case when p_kind = 'area' then 'area' else 'road' end;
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
  -- the same spot and kind again from the same device (within about 30 m, last 7 days): keep one row, refresh it
  update public.smoothing_reports r
     set note = case when v_note <> '' then v_note else r.note end, created_at = now()
   where r.device = p_device and r.kind = v_kind and r.created_at > now() - interval '7 days'
     and abs(r.lat - p_lat) < 0.00027 and abs(r.lon - p_lon) < 0.0004;
  if not found then
    insert into public.smoothing_reports (lat, lon, note, street, place, device, version, kind)
    values (p_lat, p_lon, v_note, v_street, v_place, p_device, v_version, v_kind);
  end if;
  return 'ok';
end;
$$;

revoke all on function public.request_smoothing(double precision, double precision, text, text, text, uuid, text, text) from public;
grant execute on function public.request_smoothing(double precision, double precision, text, text, text, uuid, text, text) to anon, authenticated;

-- the list for the GPS also returns the kind (a changed return type needs the old function dropped first)
drop function if exists public.my_smoothing_requests(uuid);

create function public.my_smoothing_requests(p_device uuid)
returns table (id uuid, lat double precision, lon double precision, street text, place text, note text,
               status text, created_at timestamptz, kind text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.lat, r.lon, r.street, r.place, r.note, r.status, r.created_at, r.kind
    from public.smoothing_reports r
   where p_device is not null and r.device = p_device
   order by r.created_at desc
   limit 50;
$$;

revoke all on function public.my_smoothing_requests(uuid) from public;
grant execute on function public.my_smoothing_requests(uuid) to anon, authenticated;
