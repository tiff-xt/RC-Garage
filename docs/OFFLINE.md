# Working with bad signal

Tracks and flying fields often have no signal. There are three parts to
making the site usable there, and they are switched separately.

## 1. Add to home screen (on)

The site can be added to a phone's home screen and then opens like an app,
without the browser's address bar. The icons are in
`apps/web/public/icons/`, made from the logo in `apps/web/src/app/icon.svg`.
If the logo changes, they need making again.

## 2. Pages reopen with no signal (on)

A small service worker, `apps/web/public/sw.js`, keeps a copy of each page
as it is opened. With no signal, a page that was opened before on that
device opens from its copy. A page never opened there shows a short "No
connection" page.

It is cautious on purpose:

- Every request goes to the network first. With a connection, the site
  behaves exactly as it would without the service worker.
- It saves pages and scripts from this site only. Garage data, photos, the
  chat route and shared rig pages are never touched by it.

**Safety switch.** Setting `NEXT_PUBLIC_OFFLINE=off` in Vercel and
redeploying removes the service worker from each person's browser on their
next visit.

With parts 1 and 2 alone, **guests can already use the whole app offline**,
because a guest's garage lives in the browser.

## 3. Accounts keep working offline (off until switched on)

For signed-in people, the garage lives in the database, so without this
part a save with no signal fails with "Your latest change was not saved."

Setting `NEXT_PUBLIC_OFFLINE_SYNC=on` changes how every signed-in save
works:

- The browser keeps a copy of the garage. Screens read and change that
  copy, so nothing waits for the network. The app also opens faster.
- Each change is queued in the browser as the exact batch the database
  needs, and sent in order when there is a connection.
- A notice says "No connection" and how many changes are waiting.
- Once the queue is empty, the copy is refreshed from the database, which
  stays the source of truth.
- Signing out removes the copy from that browser. Changes still waiting to
  be sent are kept, and go up the next time that person signs in there.

It is off by default because it sits under every save an account makes.
It should be tried by hand before it is on for everyone. To try it without
affecting the live site: in Vercel, add `NEXT_PUBLIC_OFFLINE_SYNC` with the
value `on` for the **Preview** environment only, redeploy a preview, and
use that preview address on a phone in aeroplane mode.

### What to know before switching it on

- **Two devices changing the same rig while one is offline.** Changes are
  sent in the order each device made them, and the last one to arrive wins
  for anything they both touched. Lists kept on a rig (reminders, to-dos,
  setups) are saved whole, so a to-do added on one device can be dropped by
  a stale save from another. Parts, history entries, spares and batteries
  are separate rows and do not have this problem.
- **A change the database refuses.** It is dropped, the "not saved" notice
  shows, and the screen is refreshed from the database. This should only
  happen if the same change was already applied.
- **Photos, chat and sharing still need a connection.**
- **Clearing browser data** before waiting changes are sent loses them.

### How it is built

- `packages/db/src/local-first-repository.ts` answers reads from a local
  copy and records each change as a batch of database operations.
- `SyncedAccountStore` in `apps/web/src/lib/garage-store.ts` keeps the
  queue, sends it, and refreshes from the database.
- `apps/web/src/lib/garage-cache.ts` is the browser storage for the copy
  and the queue.

### What has and has not been tested

Tested: a test that makes a long run of changes with nothing reaching the
database, replays the recorded batches, and checks that the database then
holds exactly what the local copy holds. In a browser against a local
stand-in for Supabase: losing signal, making changes, reloading with no
signal, reconnecting, and a second device seeing the changes. Every other
browser test was also run with this switched on.

Not tested: a real phone, a real weak signal, real Supabase, and being
offline for days.
