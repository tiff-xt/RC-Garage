-- RC Garage: mark chat messages sent with a person's own AI key.
--
-- Run this once, after 0003_chat.sql, in the Supabase SQL Editor. Messages
-- marked this way do not count toward the day's free messages. Until it is
-- run, chat keeps working and such messages are simply counted as before.

alter table messages add column own_key boolean not null default false;
