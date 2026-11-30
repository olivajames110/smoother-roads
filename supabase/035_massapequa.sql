-- 035: Farmingdale/Massapequa is now just "Massapequa, NY" (the name lives in public/areas.json; the area id stays
-- farmingdale-ny, so its places keep their area). Its only route, a two-point "Test route", is removed for good.
-- Run once in the Supabase SQL editor. Running it again is harmless.
delete from public.area_pois
 where area_id = 'farmingdale-ny'
   and kind = 'route'
   and name = 'Test route';
