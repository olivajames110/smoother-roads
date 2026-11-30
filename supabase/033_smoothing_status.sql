-- 033: smoothing requests get the statuses shown in the Street GPS (Feedback > Submitted) and managed on the site
-- (?reports): submitted (the default), planned, in_progress, done, declined. Adds the function the GPS uses to list
-- a device's own requests. Run once in the Supabase SQL editor, after 032.

alter table public.smoothing_reports drop constraint if exists smoothing_reports_status_check;
update public.smoothing_reports set status = 'submitted' where status = 'new';
update public.smoothing_reports set status = 'declined' where status = 'dismissed';
alter table public.smoothing_reports alter column status set default 'submitted';
alter table public.smoothing_reports
  add constraint smoothing_reports_status_check
  check (status in ('submitted', 'planned', 'in_progress', 'done', 'declined'));

-- a device's own requests, newest first (the device id is a random uuid kept on that PC)
create or replace function public.my_smoothing_requests(p_device uuid)
returns table (id uuid, lat double precision, lon double precision, street text, place text, note text,
               status text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.lat, r.lon, r.street, r.place, r.note, r.status, r.created_at
    from public.smoothing_reports r
   where p_device is not null and r.device = p_device
   order by r.created_at desc
   limit 50;
$$;

revoke all on function public.my_smoothing_requests(uuid) from public;
grant execute on function public.my_smoothing_requests(uuid) to anon, authenticated;
