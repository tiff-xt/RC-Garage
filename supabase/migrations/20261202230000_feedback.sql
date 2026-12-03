-- RC Garage: feedback from beta testers.
--
-- To read what comes in, open Table Editor > feedback in the Supabase
-- dashboard.
--
-- Files in this folder are applied automatically when they reach the main
-- branch (see docs/SUPABASE.md). Each is written so that running it twice
-- does no harm, which also makes it safe to paste into the SQL Editor.
--
-- Anyone can add a row, signed in or not. Nobody can read, change or delete
-- rows through the app, so one person's feedback is never shown to another.

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  -- The sender's account, when they were signed in.
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(message) between 3 and 4000),
  -- Guests can leave an address for a reply.
  email text check (char_length(email) <= 200),
  -- The kind of page it was sent from, such as /garage/[id].
  page text check (char_length(page) <= 200),
  device text check (char_length(device) <= 400),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on feedback (created_at desc);

alter table feedback enable row level security;

-- Insert only. With no select, update or delete policy, those are refused.
drop policy if exists "Anyone can send feedback" on feedback;
create policy "Anyone can send feedback" on feedback
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));

grant insert on feedback to anon, authenticated;
