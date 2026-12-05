# Security notes

How account data is protected, what was checked before beta, and what only
the owner can check in the Supabase and Vercel dashboards.

## How data is kept private

- **Every table has row-level security.** A signed-in person can only read
  and change rows that belong to them. The rules live in the database, so
  they hold even for someone calling the database directly with their own
  login. `packages/db/src/remote-repository.test.ts` checks that one
  account cannot read or change another's.
- **The browser only ever holds the publishable key.** The Supabase secret
  key, the Groq key and the Resend key exist only in Vercel and Supabase
  settings.
- **Photos are in a private bucket.** Files are reached through short-lived
  links, and each person can only touch the folder named after their id.
- **Shared rigs** go through one database function that returns a fixed set
  of fields for one token. It leaves out the owner's id and private notes.
- **Chat and import** run on the server with the person's own access token,
  so the same access rules apply there. A person's own AI key is sent with
  the request, used once and never stored.
- **Web search runs only on a person's own key**, through their provider's
  own search tool, so it is billed to them. The shared key is never given a
  search tool. The links shown under a reply are taken from the provider's
  search results by the server (web addresses only, at most six), never from
  the model's text, and saved in `messages.sources`.
- **Guests** keep everything in their own browser. Nothing is sent.
- **Feedback emails** go through `/api/feedback`, which saves the row as the
  sender (so the table's rules still apply) and then emails the owner. They
  stop for the day after 30, counted by `feedback_today()`, because Resend's
  free daily quota is shared with sign-in and password-reset emails.
- **Error reports** (Sentry, when `NEXT_PUBLIC_SENTRY_DSN` is set) carry no
  user details, request headers, bodies or variable values, and every
  string in them is redacted for keys, tokens, passwords, emails and share
  links first. See `docs/ERRORS.md`.

## Limits that hold whatever a browser sends

Added in `20261204110000_hardening.sql`:

- Chat messages on the shared AI key are counted in `chat_usage`, which can
  only be added to. Deleting chats does not give the day's allowance back.
- Imports on the shared key are counted the same way in `garage_imports`.
- Rows per account are capped (300 rigs, 5,000 history entries a rig, 12
  photos a rig, 3,000 gear items and so on), so one login cannot fill the
  database or the photo storage.
- Free-form columns have size limits.
- Feedback, which needs no account, is capped at 100 an hour in total.

- Chat and import on the shared key claim a place before the model is
  called and count after the claim (`chat_uses_since`, `import_uses`), so
  many requests sent together cannot all pass the count. A claim with no
  answer stops counting after two minutes. Usage rows are stamped with the
  real time and owner by a trigger, whatever the browser sends.
- Photo files are limited to 400 in a person's storage folder, on top of 12
  photo records for each rig.
- Each chat message sends at most 60 rigs, 80 batteries and 80 spares to the
  model, so one huge garage cannot use up the shared allowance.
- `pnpm` tests in `packages/db` cover each of these. Run the attack by hand
  with many requests at once after changing either route.

## Headers

`apps/web/next.config.ts` sends headers that stop the site being framed by
another site, stop file types being guessed, keep page addresses (and so
share tokens) out of referrers, switch off the camera, microphone, location
and payment features, and require HTTPS.

There is no full content security policy yet. The app never inserts HTML
from user data (React escapes everything, and there is no
`dangerouslySetInnerHTML`), which is the main thing such a policy guards.

## For the owner to check in the dashboards

These cannot be seen or changed from the code.

Supabase, under Authentication:

1. **Confirm email** is on, so an address has to be real to sign up.
2. **Leaked password protection** is on, and the minimum password length is
   at least 8.
3. **Rate limits** for sign-ups, sign-ins and emails are at their defaults
   or tighter.
4. **Redirect URLs** list only `https://www.rcfleets.com/**` (and the
   preview address if previews should work).

Supabase, under Advisors: run the **Security Advisor** and clear anything it
flags.

Supabase, under Database: free projects have **no automatic backups**. Until
that changes, the backup download in Settings is each person's own copy.

Vercel: the `GROQ_API_KEY`, `RESEND_API_KEY` and any Supabase secret key are
marked **Sensitive** and are not named `NEXT_PUBLIC_`.

Groq: a **spend limit of zero**, or no card on file, so the free tier can
never turn into a bill.

## Known gaps

- Deleting an account also removes its usage counts, so signing up again
  starts a fresh free allowance. That is the same allowance any new sign-up
  gets, so the limit on it is how hard new accounts are to create: keep
  email confirmation on in Supabase Auth.
- No bot check on sign-up or feedback beyond the limits above.
- No error reporting service. Errors show a "Something went wrong" page;
  nothing tells the owner they happened.
