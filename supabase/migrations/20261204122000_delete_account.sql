-- Lets a signed-in person delete their own account from Settings.
--
-- Deleting the account row removes everything that belongs to it: every
-- table that holds a person's data points at the account and is removed
-- with it. Feedback they sent is kept, with the link to them cleared.
-- Photo files are removed by the app first, through the storage service.
--
-- Runs with the definer's rights because people cannot touch the accounts
-- table themselves. It takes no input and only ever deletes the caller.
--
-- Safe to run more than once.

create or replace function delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in.';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function delete_my_account() from public;
revoke all on function delete_my_account() from anon;
grant execute on function delete_my_account() to authenticated;
