-- How many feedback rows arrived in the last day, so the server can stop
-- emailing about new feedback past a daily cap. The email service's free
-- quota is shared with sign-in emails, and a flood of fake feedback must
-- not use it up. Returns only a count: no feedback content is readable.
create or replace function feedback_today()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from feedback
  where created_at > now() - interval '1 day';
$$;

revoke all on function feedback_today() from public;
grant execute on function feedback_today() to anon, authenticated;
