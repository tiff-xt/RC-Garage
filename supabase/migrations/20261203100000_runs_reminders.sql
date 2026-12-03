-- RC Fleets: runs and maintenance reminders.
--
-- Applied automatically when it reaches the main branch. Safe to run twice.
--
-- Adds a "run" kind of history entry, and a list of maintenance reminders
-- on each rig.

alter type event_type add value if not exists 'run';

alter table vehicles
  add column if not exists reminders jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'vehicles_reminders_is_list'
  ) then
    alter table vehicles
      add constraint vehicles_reminders_is_list
      check (jsonb_typeof(reminders) = 'array' and jsonb_array_length(reminders) <= 30);
  end if;
end
$$;

-- The same save function as before, now storing a rig's reminders.
create or replace function apply_garage_ops(ops jsonb)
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
          (id, owner_id, name, type, make, model, notes, specs,
           purchased_on, sold_on, reminders, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'purchased_on')::date, (d ->> 'sold_on')::date,
          coalesce(d -> 'reminders', '[]'::jsonb),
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
          purchased_on = (d ->> 'purchased_on')::date,
          sold_on = (d ->> 'sold_on')::date,
          -- A page loaded before this change does not send reminders. Keep
          -- what is stored rather than wiping it.
          reminders = coalesce(d -> 'reminders', reminders),
          updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'touch_vehicle' then
        update vehicles set updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'delete_vehicle' then
        delete from vehicles where id = (d ->> 'id')::uuid;
      when 'insert_component' then
        insert into components
          (id, vehicle_id, slot, name, brand, installed_at, removed_at)
        values (
          (d ->> 'id')::uuid, (d ->> 'vehicle_id')::uuid, d ->> 'slot', d ->> 'name',
          nullif(d ->> 'brand', ''),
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
