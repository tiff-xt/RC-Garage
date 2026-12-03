-- RC Fleets: what things cost.
--
-- Applied automatically when it reaches the main branch. Safe to run twice.
--
-- Adds an optional price to parts, and an optional purchase price and sale
-- price to rigs. Amounts are plain numbers to the cent, with no currency.

alter table components add column if not exists price numeric(10, 2);
alter table vehicles add column if not exists purchase_price numeric(10, 2);
alter table vehicles add column if not exists sold_price numeric(10, 2);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'components_price_range'
  ) then
    alter table components
      add constraint components_price_range check (price >= 0);
    alter table vehicles
      add constraint vehicles_price_range
      check (purchase_price >= 0 and sold_price >= 0);
  end if;
end
$$;

-- The same save function as before, now storing prices.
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
           created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'purchased_on')::date, (d ->> 'sold_on')::date,
          (d ->> 'purchase_price')::numeric, (d ->> 'sold_price')::numeric,
          coalesce(d -> 'reminders', '[]'::jsonb),
          coalesce(d -> 'todos', '[]'::jsonb),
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
      else
        raise exception 'Unknown garage operation: %', kind;
    end case;
  end loop;
end;
$$;
