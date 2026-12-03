# Email templates

The emails Supabase sends for the app, kept here so there is a record of
what is live. They are not applied automatically: paste a file's contents
into the Supabase dashboard under Authentication > Emails, in the template
of the same name, and set the subject shown below.

| File                  | Supabase template | Subject                       |
| --------------------- | ----------------- | ----------------------------- |
| `reset-password.html` | Reset Password    | Reset your RC Fleets password |

Notes for editing them:

- Email programs ignore most modern CSS. Layout is done with tables and
  every style is written inline. There are no images or web fonts, which
  also keeps the emails out of spam filters.
- Keep `{{ .ConfirmationURL }}` exactly as written. Supabase puts the real
  link there.
- Colours are the Pit Lane brand: Chalk `#F2F0EB`, Asphalt `#15171A`, Race
  Red `#DC2026`, Steel `#3F5F82`.
