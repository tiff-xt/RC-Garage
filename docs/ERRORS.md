# Error reports (Sentry)

When something breaks for someone, on a page or in the chat, a report goes
to Sentry so you can see it. Nothing is sent until the steps below are done.

## Cost

Sentry's Developer plan is free: one user and 5,000 errors a month. Do not
add a card. Without one, nothing can be charged; once the month's quota is
used up, further reports are dropped until the next month.

Only errors are sent. Performance tracing and session replays are off, so
they use none of the quota.

## Switching it on

1. Sign up at sentry.io on the free Developer plan.
2. Create a project. Platform: **Next.js**. Name it `rcfleets`. Skip the
   setup wizard: the code is already in place.
3. Copy the project's **DSN** (Settings > Projects > rcfleets > Client
   Keys). It looks like `https://abc123@o12345.ingest.us.sentry.io/678`.
   A DSN is not a secret. It only lets something send reports in, and it
   ends up in the page anyway.
4. In Vercel, add `NEXT_PUBLIC_SENTRY_DSN` with that value for Production
   (and Preview if you want reports from preview builds too), then
   redeploy.
5. In Sentry, check Alerts. The default "new issue" email alert is enough.

To check it works: open the site, open the browser console and run
`setTimeout(() => { throw new Error("Sentry test") })`. The error should
appear in Sentry within a minute.

## What a report contains

- the error message and where in the code it happened;
- the page address, without anything after a `?`;
- browser, device type and operating system;
- the clicks and page changes just before it, without any text typed.

What it never contains: who the person is, cookies, request headers or
bodies, garage data, chat messages or AI prompts, or the values of
variables. Before sending, every report is passed through `redactReport`
in `packages/core/src/redact.ts`, which hides AI keys, sign-in tokens,
passwords, email addresses and private share links wherever they appear.

## Limits

- Browser stack traces show the built code, not the source. Uploading
  source maps would fix that but needs a Sentry auth token in the build.
  Worth it later, not needed for the beta.
- A provider refusing a request in chat (bad key, rate limit) is expected
  and shown to the person, so it is not reported.
