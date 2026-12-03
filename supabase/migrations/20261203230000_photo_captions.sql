-- A caption and a date for each rig photo, so a picture can be found again
-- later ("new body", "first run at the track").
--
-- Safe to run more than once.

alter table vehicle_photos
  add column if not exists caption text,
  add column if not exists taken_on date;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'vehicle_photos_caption_length'
  ) then
    alter table vehicle_photos
      add constraint vehicle_photos_caption_length
      check (caption is null or char_length(caption) <= 200);
  end if;
end $$;

-- Owners could add and delete photos; now they can also edit these two
-- fields, and nothing else. The existing row-level rule already limits
-- every change to photos of the person's own rigs.
grant update (caption, taken_on) on vehicle_photos to authenticated;
