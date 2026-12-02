# Connecting Supabase

Accounts and the database run on Supabase. Until the two environment
variables below are set, the app runs in guest mode only and the account
screens say accounts are not open.

## One-time setup

1. **Create the tables.** In the Supabase dashboard open SQL Editor, start a
   new query, paste the whole of `packages/db/supabase/0001_init.sql` and
   run it. It creates the tables, the access rules that keep each person's
   garage private, and the function the app saves through.
   Then do the same with `packages/db/supabase/0002_photos.sql`, which adds
   photo galleries: a table for the photo records and a private storage
   bucket for the image files.
2. **Set the redirect addresses.** Under Authentication > URL Configuration,
   set Site URL to the live site address, and add these to Redirect URLs:
   - `http://localhost:3000/**`
   - `https://YOUR-LIVE-DOMAIN/**`

   The confirmation and password-reset emails link back to these.

3. **Set the environment variables**, in `apps/web/.env.local` for local
   work and in the hosting provider's settings for the live site:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   The project ref is the last part of the dashboard address. Both values
   are safe to expose to browsers. Never add the secret key or the database
   password to this project: nothing in it needs them.

## Before opening sign-up to the public

- **Email sending.** Supabase's built-in email sender only delivers to
  members of the Supabase project's own team. Sign-up confirmation and
  password-reset emails to anyone else need a custom SMTP provider, set
  under Authentication > Emails.
- **Free plan pausing.** A free project with very little activity for a
  week is paused. It can be resumed from the dashboard with its data intact.

## How it works

- `apps/web/src/lib/supabase.ts` creates the browser client.
- `apps/web/src/lib/auth.ts` implements sign-up, sign-in, password reset
  and sign-out on top of it.
- `packages/db/src/remote-repository.ts` is the garage storage for
  signed-in people. Reads use the Data API. Every save goes through the
  `apply_garage_ops` database function as one batch, so a rig change and
  its history entry are stored together or not at all.
- Row level security limits every read and write to the signed-in person's
  own rows. `packages/db/src/remote-repository.test.ts` runs the real setup
  script in an in-process Postgres and checks this, including that one
  person cannot read or change another's garage.
- When someone signs in on a device that has a guest garage, the app offers
  to move it into their account.
- Photos (`apps/web/src/lib/photos.ts`) are for signed-in people only. Each
  image is shrunk in the browser to at most 1600px on its long edge before
  upload, stored in the private `rig-photos` bucket under a folder named
  after its owner, and shown through links that expire after an hour. A rig
  holds up to 12 photos.

## What has and has not been tested

Tested: the setup script, access rules and save function (unit tests on a
real Postgres engine), and the whole account flow in a browser against a
local stand-in for Supabase that runs the same setup script.

Not yet tested: photo uploads against real Supabase Storage. Its access
rules were checked on a stand-in table, not the real storage service. Do the checks in the pull request description after setup.
