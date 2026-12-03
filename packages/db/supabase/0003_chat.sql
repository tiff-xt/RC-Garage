-- RC Fleets: chat assistant.
--
-- Run this once in the Supabase dashboard, after 0001_init.sql:
-- SQL Editor > New query > paste > Run.
--
-- The threads and messages tables already exist. This lets a conversation
-- belong to one rig, and lets an assistant message carry changes that are
-- waiting for the person to confirm.

-- A conversation started from a rig's page is tied to that rig. If the rig
-- is deleted the conversation is kept, just no longer tied to it.
alter table threads
  add column vehicle_id uuid references vehicles (id) on delete set null;
create index threads_vehicle_idx on threads (vehicle_id);

-- When the assistant wants to change a rig it does not change it. It
-- attaches the proposed changes to its message, and the person confirms or
-- dismisses them in the app.
alter table messages
  add column proposal jsonb,
  add column proposal_status text
    check (proposal_status in ('pending', 'confirmed', 'dismissed'));

-- Counting today's messages is how the daily limit is enforced.
create index messages_created_idx on messages (created_at);
