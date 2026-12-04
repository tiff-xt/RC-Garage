-- Closes two ways the free allowances could be overrun, found by sending
-- many requests at once:
--
-- 1. Chat on the shared AI key was counted after the reply, so a burst of
--    messages sent together all passed the check before any was counted.
-- 2. The same for the one free import.
--
-- The fix is to claim a place first and count second. A claim
-- is a row added before the model is called. Rows can never be changed or
-- deleted from the browser, so a claim is kept in one of two ways: a reply
-- adds a second row that points back at the claim, and a claim with no
-- reply stops counting after two minutes.
--
-- Safe to run more than once.

alter table chat_usage
  add column if not exists pending boolean not null default false,
  add column if not exists reservation uuid;

alter table garage_imports
  add column if not exists pending boolean not null default false,
  add column if not exists reservation uuid;

-- Rows always carry the real time and the real owner, whatever is sent.
-- Without this a row could be back-dated to slip under "today".
create or replace function stamp_usage_row()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.created_at := now();
  new.owner_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists chat_usage_stamp on chat_usage;
create trigger chat_usage_stamp before insert on chat_usage
  for each row execute function stamp_usage_row();

drop trigger if exists garage_imports_stamp on garage_imports;
create trigger garage_imports_stamp before insert on garage_imports
  for each row execute function stamp_usage_row();

-- How many chat messages on the shared key count against the caller since
-- a moment: every answered one, plus claims from the last two minutes that
-- have not been answered yet.
create or replace function chat_uses_since(since timestamptz)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::integer
  from chat_usage u
  where u.owner_id = auth.uid()
    and u.own_key = false
    and u.created_at >= since
    and (
      not u.pending
      or (
        u.created_at > now() - interval '2 minutes'
        -- The answer must itself be a row that counts. Otherwise a claim
        -- could be cancelled by pointing a row that does not count at it.
        and not exists (
          select 1 from chat_usage answered
          where answered.reservation = u.id
            and answered.own_key = false
            and not answered.pending
        )
      )
    );
$$;
grant execute on function chat_uses_since(timestamptz) to authenticated;

-- The same count for imports on the shared key, over all time.
create or replace function import_uses()
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::integer
  from garage_imports u
  where u.owner_id = auth.uid()
    and u.own_key = false
    and (
      not u.pending
      or (
        u.created_at > now() - interval '2 minutes'
        and not exists (
          select 1 from garage_imports answered
          where answered.reservation = u.id
            and answered.own_key = false
            and not answered.pending
        )
      )
    );
$$;
grant execute on function import_uses() to authenticated;
