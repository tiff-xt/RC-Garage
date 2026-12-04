-- A record of each time someone imports rigs from their own list. It exists
-- to count imports made on the site's shared AI key, which are limited, and
-- holds nothing from the list itself.
--
-- Safe to run more than once.

create table if not exists garage_imports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- True when the import ran on the person's own AI key, which is not limited.
  own_key boolean not null default false,
  -- How many rigs the import proposed.
  rigs integer not null default 0 check (rigs >= 0),
  created_at timestamptz not null default now()
);
create index if not exists garage_imports_owner_idx on garage_imports (owner_id);

alter table garage_imports enable row level security;

drop policy if exists "People see their own imports" on garage_imports;
create policy "People see their own imports" on garage_imports
  for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "People record their own imports" on garage_imports;
create policy "People record their own imports" on garage_imports
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- No update or delete: the count cannot be reset from the browser.
grant select, insert on garage_imports to authenticated;
