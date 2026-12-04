-- Limits that hold whatever a browser sends. The app already enforces
-- friendlier versions of most of these; this is the backstop for someone
-- talking to the database directly with their own login.
--
-- Safe to run more than once.

-- 1. A count of chat messages that cannot be reset.
--
-- The daily limit on the shared AI key used to count the person's messages
-- for the day, and deleting a chat deleted its messages, which reset the
-- count. This table is written once per answered message and can only be
-- added to, so the count holds.
create table if not exists chat_usage (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- True when the reply ran on the person's own AI key, which is not limited.
  own_key boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists chat_usage_owner_idx on chat_usage (owner_id, created_at);

alter table chat_usage enable row level security;

drop policy if exists "People see their own chat usage" on chat_usage;
create policy "People see their own chat usage" on chat_usage
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "People record their own chat usage" on chat_usage;
create policy "People record their own chat usage" on chat_usage
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- No update or delete.
grant select, insert on chat_usage to authenticated;

-- 2. A ceiling on rows per account, so one login cannot fill the database.
-- Each is far above what a real garage holds.
create or replace function enforce_row_cap()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  total bigint;
begin
  -- tg_argv[0] is the column that groups the rows, tg_argv[1] the ceiling.
  execute format(
    'select count(*) from %I where %I = $1', tg_table_name, tg_argv[0]
  )
  into total
  using (to_jsonb(new) ->> tg_argv[0])::uuid;
  if total >= tg_argv[1]::bigint then
    raise exception 'The limit for % has been reached.', tg_table_name
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists vehicles_row_cap on vehicles;
create trigger vehicles_row_cap before insert on vehicles
  for each row execute function enforce_row_cap('owner_id', '300');

drop trigger if exists components_row_cap on components;
create trigger components_row_cap before insert on components
  for each row execute function enforce_row_cap('vehicle_id', '500');

drop trigger if exists vehicle_events_row_cap on vehicle_events;
create trigger vehicle_events_row_cap before insert on vehicle_events
  for each row execute function enforce_row_cap('vehicle_id', '5000');

-- The app allows 12 photos a rig. This makes the database agree, which is
-- what keeps photo storage inside its allowance.
drop trigger if exists vehicle_photos_row_cap on vehicle_photos;
create trigger vehicle_photos_row_cap before insert on vehicle_photos
  for each row execute function enforce_row_cap('vehicle_id', '12');

drop trigger if exists inventory_items_row_cap on inventory_items;
create trigger inventory_items_row_cap before insert on inventory_items
  for each row execute function enforce_row_cap('owner_id', '3000');

drop trigger if exists gear_events_row_cap on gear_events;
create trigger gear_events_row_cap before insert on gear_events
  for each row execute function enforce_row_cap('owner_id', '10000');

drop trigger if exists threads_row_cap on threads;
create trigger threads_row_cap before insert on threads
  for each row execute function enforce_row_cap('owner_id', '500');

drop trigger if exists messages_row_cap on messages;
create trigger messages_row_cap before insert on messages
  for each row execute function enforce_row_cap('thread_id', '1000');

-- 3. A ceiling on the size of the free-form columns. "not valid" means rows
-- already stored are left alone; every new or changed row is checked.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vehicles_json_size') then
    alter table vehicles add constraint vehicles_json_size check (
      octet_length(specs::text) <= 20000
      and octet_length(reminders::text) <= 40000
      and octet_length(todos::text) <= 80000
      and octet_length(setups::text) <= 200000
    ) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_size') then
    alter table messages add constraint messages_size check (
      char_length(content) <= 20000
      and (proposal is null or octet_length(proposal::text) <= 60000)
    ) not valid;
  end if;
end $$;

-- 4. Feedback can be sent without an account, so cap how fast it arrives.
-- Runs with the definer's rights because nobody may read the table.
create or replace function throttle_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    select count(*) from feedback
    where created_at > now() - interval '1 hour'
  ) >= 100 then
    raise exception 'Too much feedback is arriving right now. Try again later.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists feedback_throttle on feedback;
create trigger feedback_throttle before insert on feedback
  for each row execute function throttle_feedback();
