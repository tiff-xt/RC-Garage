# Running the beta

What is in place for a beta with real RC people, and how to use it.

## Beta tag

`stage` in `packages/core/src/brand.ts` is set to `"beta"`. That shows a
Beta tag by the logo and switches on the feedback prompt. Set it to
`"live"` at launch.

## Feedback

- **Where people send it:** the Feedback button in the header on wide
  screens, and Send feedback in the More menu on phones. Guests can send
  it too, and can leave an email address for a reply.
- **The one-time prompt:** once someone has four entries in their log, the
  garage page asks what is missing. It goes away for good when they answer
  or dismiss it.
- **Where to read it:** Supabase dashboard > Table Editor > `feedback`.
  Each row has the message, its kind (bug, idea, other), the kind of page
  it was sent from, the browser and screen size, the sender's account if
  they were signed in, and their email if they gave one.
- **Privacy:** nobody can read feedback through the app. People can only
  add it.

Not built: screenshots on feedback, and replies inside the app.

For conversation between testers, a Discord server or a thread in an RC
community works better than a form. That is not part of the app.

## Analytics

Usage analytics go to Amplitude, on its free plan (2 million events a
month, no card). It stays off until the key is set.

To switch it on:

1. Create a free Amplitude account and a project.
2. Copy the project's API key. It is a public key: it can only send
   events, so it is safe in the browser.
3. In Vercel, add `NEXT_PUBLIC_AMPLITUDE_API_KEY` with that key, then
   redeploy.

What is recorded:

- Page views, by kind of page (`/garage/[id]`, never the real address)
- Sign-ups and log-ins
- Add rig opened, rig created (with its type), updated, deleted
- Parts installed and removed, entries added, edited and deleted
- Photos added
- Chat messages sent, chat limits reached, changes saved or dismissed
- Own AI key saved or removed (with the provider's name)
- Share links created, copied and stopped; shared rigs viewed
- Backups downloaded and loaded; guest garages moved into an account
- Feedback opened and sent

What is never recorded: anything a person types (rig names, notes, parts,
chat messages, feedback), email addresses, IP addresses, page addresses,
rig ids and share links. Signed-in people are identified by their
account's random id. Automatic capture of clicks and forms is switched
off, and cannot be switched on from Amplitude's dashboard.

The full list of events lives in `apps/web/src/lib/analytics.ts`. Add new
events there, so the list stays the single place that says what is sent.

Useful first charts in Amplitude: a funnel from Signed Up to Rig Created
to Entry Added; Chat Limit Reached over time; rigs created per person.

## Before inviting testers

- **Sign-up email.** Supabase's built-in email only reaches members of the
  Supabase project. Either turn off "Confirm email" in Supabase
  (Authentication > Sign In / Providers > Email) so sign-up needs no
  email, or connect an email service. Password reset emails need the
  email service either way.
- **Free tier limits.** Supabase pauses a free project after a week with
  no activity. The shared Groq quota is one pool for all testers.
- **Keep it small.** 15 to 30 testers fits comfortably inside every free
  limit.
