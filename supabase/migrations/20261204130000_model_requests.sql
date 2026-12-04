-- Models people own that the "Find your model" list does not have yet.
--
-- When a signed-in person adds a rig without picking a model from the
-- list, the make, model and type they typed are noted here. That shows
-- which models are worth adding next, from what people really own.
--
-- To see the most wanted, run this in the SQL Editor:
--
--   select lower(make) as make, lower(model) as model, type,
--          count(distinct owner_id) as people
--   from model_requests
--   group by 1, 2, 3
--   order by people desc
--   limit 100;
--
-- People can add rows and read their own, nothing else. The row is
-- stamped with the real owner and time, whatever the browser sends.
--
-- Safe to run more than once.

create table if not exists model_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  make text check (char_length(make) <= 80),
  model text not null check (char_length(model) between 1 and 80),
  type text not null check (char_length(type) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists model_requests_owner_idx on model_requests (owner_id);

alter table model_requests enable row level security;

drop policy if exists "People note models for themselves" on model_requests;
create policy "People note models for themselves" on model_requests
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- Needed so the row limit below can count a person's own rows.
drop policy if exists "People see the models they noted" on model_requests;
create policy "People see the models they noted" on model_requests
  for select to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert on model_requests to authenticated;

drop trigger if exists model_requests_stamp on model_requests;
create trigger model_requests_stamp before insert on model_requests
  for each row execute function stamp_usage_row();

drop trigger if exists model_requests_row_cap on model_requests;
create trigger model_requests_row_cap before insert on model_requests
  for each row execute function enforce_row_cap('owner_id', '300');
