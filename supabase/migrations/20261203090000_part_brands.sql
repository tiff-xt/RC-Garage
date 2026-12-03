-- RC Fleets: record who makes each part.
--
-- Applied automatically when it reaches the main branch. Safe to run twice.
--
-- Adds an optional brand to parts, such as "Hobbywing" on an ESC. Parts
-- logged before this keep working with no brand.

alter table components add column if not exists brand text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'components_brand_length'
  ) then
    alter table components
      add constraint components_brand_length check (char_length(brand) <= 80);
  end if;
end
$$;

-- The same save function as before, now storing a part's brand.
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
           purchased_on, sold_on, created_at, updated_at)
        values (
          (d ->> 'id')::uuid, auth.uid(), d ->> 'name', (d ->> 'type')::vehicle_type,
          d ->> 'make', d ->> 'model', d ->> 'notes',
          coalesce(d -> 'specs', '{}'::jsonb),
          (d ->> 'purchased_on')::date, (d ->> 'sold_on')::date,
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

-- The same shared-rig function as before, now including each part's brand.
create or replace function get_shared_rig(share_token text)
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
          'slot', c.slot, 'name', c.name, 'brand', c.brand,
          'installed_at', c.installed_at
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
