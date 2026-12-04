-- Photo files could be uploaded straight to storage with no photo record,
-- so the 12-a-rig limit on records did not limit the files themselves.
-- This limits the files in a person's folder.
--
-- Safe to run more than once.

-- Photo files: at most 400 in a person's folder. Runs with the definer's
-- rights so that the count is not itself subject to the storage rules.
create or replace function rig_photo_file_count()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
  from storage.objects o
  where o.bucket_id = 'rig-photos'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;
revoke all on function rig_photo_file_count() from public;
grant execute on function rig_photo_file_count() to authenticated;

drop policy if exists "Owners upload their own rig photos" on storage.objects;
create policy "Owners upload their own rig photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rig-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and rig_photo_file_count() < 400
  );
