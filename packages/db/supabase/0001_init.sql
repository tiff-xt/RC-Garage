-- RC Fleets: first database setup for Supabase.
--
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It creates the tables, the access rules that keep each person's garage
-- private, and one function the app uses to save changes safely.
--
-- Keep this file in step with packages/db/src/schema.ts.

create type vehicle_type as enum (
  'car', 'truck', 'crawler', 'drone', 'plane', 'helicopter', 'boat', 'other'
);
create type event_type as enum (
  'created', 'part_installed', 'part_removed', 'spec_changed', 'maintenance', 'note'
);
create type event_source as enum ('manual', 'chat');
create type message_role as enum ('user', 'assistant');

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  type vehicle_type not null,
  make text check (char_length(make) <= 80),
  model text check (char_length(model) <= 80),
  notes text check (char_length(notes) <= 4000),
  specs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index vehicles_owner_idx on vehicles (owner_id);

create table components (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles (id) on delete cascade,
  slot text not null check (char_length(slot) between 1 and 40),
  name text not null check (char_length(name) between 1 and 120),
  installed_at timestamptz not null,
  removed_at timestamptz
);
create index components_vehicle_idx on components (vehicle_id);

-- History. The app only ever adds rows here, apart from corrections to
-- notes and maintenance entries that a person wrote themselves.
create table vehicle_events (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles (id) on delete cascade,
  type event_type not null,
  summary text not null check (char_length(summary) between 1 and 200),
  detail text check (char_length(detail) <= 4000),
  before text,
  after text,
  source event_source not null default 'manual',
  occurred_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  edited_at timestamptz
);
create index vehicle_events_vehicle_time_idx on vehicle_events (vehicle_id, occurred_at);

create table threads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index threads_owner_idx on threads (owner_id);

create table messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads (id) on delete cascade,
  role message_role not null,
  content text not null,
  created_at timestamptz not null default now()
);
create index messages_thread_idx on messages (thread_id);

-- Access rules (row level security). Signed-in people can see and change
-- only their own rows. Visitors who are not signed in can see nothing.

alter table vehicles enable row level security;
alter table components enable row level security;
alter table vehicle_events enable row level security;
alter table threads enable row level security;
alter table messages enable row level security;

create policy "Owners manage their own vehicles" on vehicles
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage parts on their own vehicles" on components
  for all to authenticated
  using (exists (
    select 1 from vehicles v
    where v.id = components.vehicle_id and v.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from vehicles v
    where v.id = components.vehicle_id and v.owner_id = (select auth.uid())
  ));

create policy "Owners manage history on their own vehicles" on vehicle_events
  for all to authenticated
  using (exists (
    select 1 from vehicles v
    where v.id = vehicle_events.vehicle_id and v.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from vehicles v
    where v.id = vehicle_events.vehicle_id and v.owner_id = (select auth.uid())
  ));

create policy "Owners manage their own threads" on threads
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage messages in their own threads" on messages
  for all to authenticated
  using (exists (
    select 1 from threads t
    where t.id = messages.thread_id and t.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from threads t
    where t.id = messages.thread_id and t.owner_id = (select auth.uid())
  ));

grant select, insert, update, delete
  on vehicles, components, vehicle_events, threads, messages
  to authenticated;

-- Saves a batch of changes as one unit: either every change in the batch is
-- kept or none is. The app sends a rig change and its history entry together
-- through this, so a rig's profile and its log can never disagree.
--
-- It runs with the caller's own permissions, so the access rules above still
-- apply to everything it does.
create function apply_garage_ops(ops jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  item jsonb;
  kind text;
  d jsonb;
begin
  if ops is null or jsonb_typeof(ops) <> 'array' then
    raise exception 'ops must be a JSON array';
  end if;

  for item in select value from jsonb_array_elements(ops) loop
    kind := item ->> 'op';
    d := item -> 'data';

    case kind
      when 'insert_vehicle' then
        -- The owner is always the signed-in person, whatever the client sent.
        insert into vehicles
          (id, owner_id, name, type, make, model, notes, specs, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'created_at')::timestamptz, (d ->> 'updated_at')::timestamptz
        );
      when 'update_vehicle' then
        update vehicles set
          name = d ->> 'name',
          type = (d ->> 'type')::vehicle_type,
          make = d ->> 'make',
          model = d ->> 'model',
          notes = d ->> 'notes',
          specs = coalesce(d -> 'specs', '{}'::jsonb),
          updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'touch_vehicle' then
        update vehicles set updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'delete_vehicle' then
        delete from vehicles where id = (d ->> 'id')::uuid;
      when 'insert_component' then
        insert into components (id, vehicle_id, slot, name, installed_at, removed_at)
        values (
          (d ->> 'id')::uuid, (d ->> 'vehicle_id')::uuid, d ->> 'slot', d ->> 'name',
          (d ->> 'installed_at')::timestamptz, (d ->> 'removed_at')::timestamptz
        );
      when 'remove_component' then
        update components set removed_at = (d ->> 'removed_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'insert_event' then
        insert into vehicle_events
          (id, vehicle_id, type, summary, detail, before, after, source,
           occurred_at, recorded_at, edited_at)
        values (
          (d ->> 'id')::uuid, (d ->> 'vehicle_id')::uuid, (d ->> 'type')::event_type,
          d ->> 'summary', d ->> 'detail', d ->> 'before', d ->> 'after',
          (d ->> 'source')::event_source,
          (d ->> 'occurred_at')::timestamptz, (d ->> 'recorded_at')::timestamptz,
          (d ->> 'edited_at')::timestamptz
        );
      when 'update_event' then
        update vehicle_events set
          summary = d ->> 'summary',
          detail = d ->> 'detail',
          occurred_at = (d ->> 'occurred_at')::timestamptz,
          edited_at = (d ->> 'edited_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'delete_event' then
        delete from vehicle_events where id = (d ->> 'id')::uuid;
      else
        raise exception 'Unknown garage operation: %', kind;
    end case;
  end loop;
end;
$$;

revoke all on function apply_garage_ops(jsonb) from public, anon;
grant execute on function apply_garage_ops(jsonb) to authenticated;
