-- RC Fleets: more to record about batteries and spares.
--
-- Applied automatically when it reaches the main branch. Safe to run twice.
--
-- Batteries gain a connector, a C rating, internal resistance with the day
-- it was measured, a purchase date and the day last used. Spares gain a
-- quantity and a part number.

alter table inventory_items
  add column if not exists connector text check (char_length(connector) <= 30),
  add column if not exists c_rating integer check (c_rating between 1 and 999),
  add column if not exists internal_resistance numeric(6, 2)
    check (internal_resistance between 0 and 999),
  add column if not exists ir_measured_on date,
  add column if not exists purchased_on date,
  add column if not exists last_used_on date,
  add column if not exists quantity integer not null default 1
    check (quantity between 1 and 9999),
  add column if not exists part_number text check (char_length(part_number) <= 60);

-- The same save function as before, now storing these fields.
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
           setups, favorite, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'purchased_on')::date, (d ->> 'sold_on')::date,
          (d ->> 'purchase_price')::numeric, (d ->> 'sold_price')::numeric,
          coalesce(d -> 'reminders', '[]'::jsonb),
          coalesce(d -> 'todos', '[]'::jsonb),
          coalesce(d -> 'setups', '[]'::jsonb),
          coalesce((d ->> 'favorite')::boolean, false),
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
          favorite = coalesce((d ->> 'favorite')::boolean, favorite),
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
           cells, capacity_mah, cycles, retired_on, connector, c_rating,
           internal_resistance, ir_measured_on, purchased_on, last_used_on,
           quantity, part_number, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'kind', d ->> 'name',
          nullif(d ->> 'brand', ''), (d ->> 'price')::numeric, d ->> 'notes',
          d ->> 'slot', d ->> 'origin',
          (d ->> 'cells')::integer, (d ->> 'capacity_mah')::integer,
          coalesce((d ->> 'cycles')::integer, 0), (d ->> 'retired_on')::date,
          nullif(d ->> 'connector', ''), (d ->> 'c_rating')::integer,
          (d ->> 'internal_resistance')::numeric,
          (d ->> 'ir_measured_on')::date, (d ->> 'purchased_on')::date,
          (d ->> 'last_used_on')::date,
          coalesce((d ->> 'quantity')::integer, 1),
          nullif(d ->> 'part_number', ''),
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
          -- A page loaded before these fields existed does not send them.
          -- Keep what is stored. A field sent as null clears it.
          connector = case when d ? 'connector'
            then nullif(d ->> 'connector', '') else connector end,
          c_rating = case when d ? 'c_rating'
            then (d ->> 'c_rating')::integer else c_rating end,
          internal_resistance = case when d ? 'internal_resistance'
            then (d ->> 'internal_resistance')::numeric
            else internal_resistance end,
          ir_measured_on = case when d ? 'ir_measured_on'
            then (d ->> 'ir_measured_on')::date else ir_measured_on end,
          purchased_on = case when d ? 'purchased_on'
            then (d ->> 'purchased_on')::date else purchased_on end,
          last_used_on = case when d ? 'last_used_on'
            then (d ->> 'last_used_on')::date else last_used_on end,
          quantity = coalesce((d ->> 'quantity')::integer, quantity),
          part_number = case when d ? 'part_number'
            then nullif(d ->> 'part_number', '') else part_number end,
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
