-- RC Fleets: history for spares and batteries.
--
-- Applied automatically when it reaches the main branch. Safe to run twice.
--
-- Rig history hangs off a rig. Gear belongs to a person, so its history
-- gets its own table, shown alongside rig history on the History page.

-- The app lists gear entries under their own kind. Rig history never uses
-- it, but the list of kinds is kept the same in both places.
alter type event_type add value if not exists 'gear';

create table if not exists gear_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  summary text not null check (char_length(summary) between 1 and 200),
  detail text check (char_length(detail) <= 4000),
  source event_source not null default 'manual',
  occurred_at timestamptz not null default now(),
  recorded_at timestamptz not null default now()
);
create index if not exists gear_events_owner_idx on gear_events (owner_id, occurred_at desc);

alter table gear_events enable row level security;

drop policy if exists "Owners manage their own gear history" on gear_events;
create policy "Owners manage their own gear history" on gear_events
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

grant select, insert, delete on gear_events to authenticated;

-- The same save function as before, now writing gear history.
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
           purchased_on, sold_on, purchase_price, sold_price, reminders, todos,
           setups, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'purchased_on')::date, (d ->> 'sold_on')::date,
          (d ->> 'purchase_price')::numeric, (d ->> 'sold_price')::numeric,
          coalesce(d -> 'reminders', '[]'::jsonb),
          coalesce(d -> 'todos', '[]'::jsonb),
          coalesce(d -> 'setups', '[]'::jsonb),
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
          -- A page loaded before prices existed does not send them. Keep
          -- what is stored. A price sent as null clears it.
          purchase_price = case when d ? 'purchase_price'
            then (d ->> 'purchase_price')::numeric else purchase_price end,
          sold_price = case when d ? 'sold_price'
            then (d ->> 'sold_price')::numeric else sold_price end,
          -- A page loaded before these lists existed does not send them.
          -- Keep what is stored rather than wiping it.
          reminders = coalesce(d -> 'reminders', reminders),
          todos = coalesce(d -> 'todos', todos),
          setups = coalesce(d -> 'setups', setups),
          updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'touch_vehicle' then
        update vehicles set updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'delete_vehicle' then
        delete from vehicles where id = (d ->> 'id')::uuid;
      when 'insert_component' then
        insert into components
          (id, vehicle_id, slot, name, brand, price, installed_at, removed_at)
        values (
          (d ->> 'id')::uuid, (d ->> 'vehicle_id')::uuid, d ->> 'slot', d ->> 'name',
          nullif(d ->> 'brand', ''), (d ->> 'price')::numeric,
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
      when 'insert_item' then
        -- The owner is always the signed-in person, whatever the client sent.
        insert into inventory_items
          (id, owner_id, kind, name, brand, price, notes, slot, origin,
           cells, capacity_mah, cycles, retired_on, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'kind', d ->> 'name',
          nullif(d ->> 'brand', ''), (d ->> 'price')::numeric, d ->> 'notes',
          d ->> 'slot', d ->> 'origin',
          (d ->> 'cells')::integer, (d ->> 'capacity_mah')::integer,
          coalesce((d ->> 'cycles')::integer, 0), (d ->> 'retired_on')::date,
          (d ->> 'created_at')::timestamptz, (d ->> 'updated_at')::timestamptz
        );
      when 'update_item' then
        update inventory_items set
          kind = d ->> 'kind',
          name = d ->> 'name',
          brand = nullif(d ->> 'brand', ''),
          price = (d ->> 'price')::numeric,
          notes = d ->> 'notes',
          slot = d ->> 'slot',
          origin = d ->> 'origin',
          cells = (d ->> 'cells')::integer,
          capacity_mah = (d ->> 'capacity_mah')::integer,
          cycles = coalesce((d ->> 'cycles')::integer, 0),
          retired_on = (d ->> 'retired_on')::date,
          updated_at = (d ->> 'updated_at')::timestamptz
        where id = (d ->> 'id')::uuid;
      when 'delete_item' then
        delete from inventory_items where id = (d ->> 'id')::uuid;
      when 'insert_gear_event' then
        -- The owner is always the signed-in person, whatever the client sent.
        insert into gear_events
          (id, owner_id, summary, detail, source, occurred_at, recorded_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'summary', d ->> 'detail',
          coalesce((d ->> 'source')::event_source, 'manual'),
          (d ->> 'occurred_at')::timestamptz, (d ->> 'recorded_at')::timestamptz
        );
      when 'delete_gear_events' then
        delete from gear_events where owner_id = auth.uid();
      else
        raise exception 'Unknown garage operation: %', kind;
    end case;
  end loop;
end;
$$;
