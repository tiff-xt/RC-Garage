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
   Then `packages/db/supabase/0003_chat.sql`, which lets a chat be tied to a
   rig and lets the assistant's replies carry a change for you to confirm.
   Then `packages/db/supabase/0004_rig_dates.sql`, which adds a purchase
   date and a sell date to rigs.
2. **Set the redirect addresses.** Under Authentication > URL Configuration,
   set Site URL to `https://www.rcfleets.com`, and add these to Redirect
   URLs:
   - `http://localhost:3000/**`
   - `https://www.rcfleets.com/**`
   - `https://rcfleets.com/**`
   - `https://rcgarageapp.vercel.app/**` (the earlier address, kept so old
     links still work)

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

## Switching on chat

Chat stays off, and the site looks exactly as it did, until both of these
are done:

1. Run `packages/db/supabase/0003_chat.sql` in the SQL Editor.
2. In Vercel, add an environment variable named exactly `GROQ_API_KEY` with
   a key from console.groq.com, then redeploy. Never give it a name that
   starts with `NEXT_PUBLIC_`, and never paste the key anywhere else.

Two optional settings: `GROQ_MODEL` (default `openai/gpt-oss-120b`) and
`CHAT_DAILY_LIMIT` (messages per person per day, default 20).

How it is kept safe and free:

- The key is only read by the `/api/chat` route on the server.
- That route acts as the signed-in person, using their own session, so the
  database's access rules apply to everything it reads and writes.
- The assistant can read a garage but cannot change it. It prepares a
  change and the person presses Save to history.
- Groq's free plan refuses requests over its limits instead of charging.
  When that happens people see a "try again in a few minutes" message.
- The daily limit counts a person's saved messages, so deleting chats frees
  up the count. It protects the shared free quota from accidents, not from
  someone determined. Tighten it before any paid plan.

## People using their own AI key

Signed-in people can add their own key for Groq, OpenAI, Anthropic or
Google Gemini under Settings.

- The key is kept in their browser only. It is sent with each chat message,
  used for that one reply, and never stored or logged by the site.
- With their own key the daily limit does not apply and the site's Groq
  quota is not used. Their provider bills them, not you.
- The default model for each service is in
  `apps/web/src/lib/ai-providers.ts`. Model names go out of date, so check
  them now and then. People can also type a model name themselves.
- Run `packages/db/supabase/0005_chat_own_key.sql` so that messages sent
  with a person's own key do not count toward their free messages. Chat
  works without it, but those messages are then counted.
- Only the Groq path has been run end to end (against a stand-in). The
  OpenAI, Anthropic and Google paths have never made a real call.

## Sharing a rig

Run `packages/db/supabase/0006_sharing.sql` to switch on share links. Until
it is run, the Share button on a rig reports that sharing could not be
loaded, and nothing else is affected.

- A rig is private until its owner creates a link. The link carries a long
  random token and opens a read-only page at `/shared/<token>`.
- Visitors see the rig's name, type, make, model, photos, current parts
  and specs, plus its history unless the owner switches that off. They do
  not see the rig's notes, other rigs, or anything about the owner.
- Visitors never read the tables. They can only call one database function
  with a token, and that function decides what to hand back.
- Stopping sharing deletes the link for good. Sharing again makes a new one.
- Shared pages ask search engines not to list them.
- A photo's address includes the owner's account id, a random identifier
  that gives no access to anything.

## Sign-in with Google and other services

See `docs/SOCIAL-LOGIN.md`. The buttons stay hidden until a service is set
up and named in `NEXT_PUBLIC_SOCIAL_LOGINS`.

## Database changes that apply themselves

The numbered scripts in `packages/db/supabase/` (0001 to 0006) were run by
hand and are the starting point. Every change since lives in
`supabase/migrations/` at the top of the repository, and Supabase applies
new files there by itself when they reach the `main` branch.

To switch that on, once:

1. In the Supabase dashboard, open Project Settings > Integrations and
   find the GitHub integration. Connect this GitHub repository if it
   is not connected yet.
2. Set the working directory to `.` (the `supabase` folder is at the top
   of the repository).
3. Turn on **Deploy to production**, with `main` as the production branch.
   Leave automatic branching off: preview branches are a paid feature.

After that, merging a pull request that adds a file to
`supabase/migrations/` runs it. Check the Supabase check on the merge
commit, or Table Editor, to confirm.

Rules for files in `supabase/migrations/`:

- Name them `YYYYMMDDHHMMSS_what_it_does.sql`. They run in name order.
- Write them so that running twice does no harm (`create table if not
exists`, `drop policy if exists` before `create policy`). The tests run
  each one twice to hold this. It also means a file can still be pasted
  into the SQL Editor if the automatic run ever fails.
- Never edit or delete a file that has already been applied. Add a new
  one.

Good to know:

- There is no `supabase/config.toml` on purpose, so nothing but the SQL
  files is pushed. Sign-in settings stay as set in the dashboard.
- With no config file, Supabase's deploy step also switches on its
  Database Webhooks feature. It is free and unused here.
- A brand-new Supabase project still needs 0001 to 0006 run by hand first.
- This has not been run against the real project yet. The first file,
  the `feedback` table, is the test.
