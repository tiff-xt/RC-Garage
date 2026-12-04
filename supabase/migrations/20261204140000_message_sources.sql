-- The web pages behind an assistant reply, when the person's own AI key
-- searched the web. Taken from the provider's search results by the server,
-- never from the model's text. At most six links of plain web addresses.
alter table messages add column if not exists sources jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'messages_sources_shape'
  ) then
    alter table messages add constraint messages_sources_shape check (
      sources is null
      or (
        jsonb_typeof(sources) = 'array'
        and jsonb_array_length(sources) <= 6
        and octet_length(sources::text) <= 16000
      )
    );
  end if;
end $$;
