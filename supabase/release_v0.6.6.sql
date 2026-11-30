-- Smoother Roads v0.6.6 release (Canada part 1): the Montreal, Edmonton and Sept-Iles requests become Released.
-- Ottawa and Quebec stay as they are (part 2). Paste into the Supabase SQL Editor and run once, AFTER the upload
-- (running it again changes nothing).

begin;

insert into public.area_status (area_id, status, updated_at)
values
  ('acaf4a69-fd59-4ffa-a637-c93caebcde46', 'released', now()),  -- Montreal
  ('fbe11536-a1ee-4df4-bd75-db8c67688769', 'released', now()),  -- Edmonton
  ('2f2c81df-7075-491b-a1ce-02aa986be44a', 'released', now())   -- Sept-Iles
on conflict (area_id) do update set status = 'released', reason = null, updated_at = now();

commit;
