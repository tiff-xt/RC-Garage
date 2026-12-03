-- RC Fleets: photo galleries for rigs.
--
-- Run this once in the Supabase dashboard, after 0001_init.sql:
-- SQL Editor > New query > paste > Run.
--
-- Photos are for signed-in people only. The image files live in a private
-- storage bucket, and this table records which rig each one belongs to.

create table vehicle_photos (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles (id) on delete cascade,
  -- Location of the file in the rig-photos bucket:
  -- <owner id>/<vehicle id>/<photo id>.<extension>
  path text not null unique,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  created_at timestamptz not null default now()
);
create index vehicle_photos_vehicle_idx on vehicle_photos (vehicle_id);

alter table vehicle_photos enable row level security;

create policy "Owners manage photos of their own vehicles" on vehicle_photos
  for all to authenticated
  using (exists (
    select 1 from vehicles v
    where v.id = vehicle_photos.vehicle_id and v.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from vehicles v
    where v.id = vehicle_photos.vehicle_id and v.owner_id = (select auth.uid())
  ));

grant select, insert, delete on vehicle_photos to authenticated;

-- The bucket is private: files can only be reached through short-lived
-- links that the app requests for the signed-in owner. Each file is capped
-- at 2 MB, and the app shrinks photos well below that before uploading.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rig-photos', 'rig-photos', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- People can only touch files inside the folder named after their own id.
create policy "Owners read their own rig photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'rig-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners upload their own rig photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rig-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Owners delete their own rig photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'rig-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
