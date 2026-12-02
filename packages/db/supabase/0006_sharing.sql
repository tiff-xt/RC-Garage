-- RC Garage: share a rig with a public, read-only link.
--
-- Run this once, after 0002_photos.sql, in the Supabase SQL Editor.
--
-- A rig is private unless its owner turns sharing on. That creates a row
-- here with a long random token, and the link carries the token. Turning
-- sharing off deletes the row, and the link stops working at once.
--
-- Visitors never read the tables. They can only call get_shared_rig with a
-- token, which hands back the chosen details of that one rig and nothing
-- that identifies its owner.

create table vehicle_shares (
  vehicle_id uuid primary key references vehicles (id) on delete cascade,
  -- 32 random hex characters. Too long to guess.
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  include_history boolean not null default true,
  created_at timestamptz not null default now()
);

alter table vehicle_shares enable row level security;

create policy "Owners manage sharing of their own vehicles" on vehicle_shares
  for all to authenticated
  using (exists (
    select 1 from vehicles v
    where v.id = vehicle_shares.vehicle_id and v.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from vehicles v
    where v.id = vehicle_shares.vehicle_id and v.owner_id = (select auth.uid())
  ));

grant select, insert, update, delete on vehicle_shares to authenticated;

-- What a visitor with the link gets. It runs with the definer's rights so
-- that it can read the one shared rig, and it is the only way in.
-- Left out on purpose: the owner's id, the rig's private notes, and parts
-- that have been removed (those appear in the history, if it is included).
create function get_shared_rig(share_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'name', v.name,
    'type', v.type,
    'make', v.make,
    'model', v.model,
    'specs', v.specs,
    'parts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'slot', c.slot, 'name', c.name, 'installed_at', c.installed_at
        ) order by c.slot
      )
      from components c
      where c.vehicle_id = v.id and c.removed_at is null
    ), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(
        jsonb_build_object('path', p.path, 'width', p.width, 'height', p.height)
        order by p.created_at
      )
      from vehicle_photos p
      where p.vehicle_id = v.id
    ), '[]'::jsonb),
    'history', case when s.include_history then coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', e.id, 'type', e.type, 'summary', e.summary, 'detail', e.detail,
          'before', e.before, 'after', e.after, 'occurred_at', e.occurred_at
        ) order by e.occurred_at desc, e.recorded_at desc
      )
      from (
        select * from vehicle_events
        where vehicle_id = v.id
        order by occurred_at desc, recorded_at desc
        limit 200
      ) e
    ), '[]'::jsonb) end
  )
  from vehicle_shares s
  join vehicles v on v.id = s.vehicle_id
  where s.token = share_token and char_length(share_token) >= 32
$$;

revoke all on function get_shared_rig(text) from public;
grant execute on function get_shared_rig(text) to anon, authenticated;

-- Photos of a shared rig can be viewed by anyone, for as long as it is
-- shared. The files themselves stay in the private bucket.
create function is_shared_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from vehicle_photos p
    join vehicle_shares s on s.vehicle_id = p.vehicle_id
    where p.path = object_name
  )
$$;

revoke all on function is_shared_photo(text) from public;
grant execute on function is_shared_photo(text) to anon, authenticated;

create policy "Anyone can view photos of shared rigs" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'rig-photos' and public.is_shared_photo(name));
