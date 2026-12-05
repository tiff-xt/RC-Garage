# Handoff notes

Where RC Fleets stands, what is set up, and decisions that were made on the
owner's behalf and can be overruled. Last updated December 4, 2026, at the
start of the public beta.

## Where it stands

Live at [rcfleets.com](https://www.rcfleets.com) as a free beta. Everything
below is set up and was checked on the live site:

| Piece                                          | Status                                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hosting                                        | Vercel. Merging to `main` deploys to production.                                                                                                  |
| Database, sign-in, photos                      | Supabase (free plan). Migrations in `supabase/migrations/` apply on merge.                                                                        |
| Email sign-up, log in, log out, password reset | Working. Email confirmation is switched off on purpose.                                                                                           |
| Google sign-in                                 | Working, app published and branding verified in Google Cloud.                                                                                     |
| Sign-in emails                                 | Resend as Supabase's SMTP sender.                                                                                                                 |
| Assistant                                      | Groq shared key with a daily limit per person (`CHAT_DAILY_LIMIT`, default 20). Own keys for OpenAI, Anthropic, Google and Groq, with web search. |
| Feedback                                       | Saved in the `feedback` table and emailed to rcfleetsapp@gmail.com, up to 30 emails a day.                                                        |
| Error reports                                  | Sentry, free Developer plan, errors only and redacted.                                                                                            |
| Analytics                                      | Amplitude.                                                                                                                                        |
| Usage alerts                                   | Spend limits and usage alerts set per `docs/SECURITY.md`.                                                                                         |
| CI                                             | `.github/workflows/ci.yml` runs `pnpm check` and `pnpm a11y` on every pull request.                                                               |
| Stock models check                             | `.github/workflows/stock-models.yml`, on the 2nd of each month.                                                                                   |

## Watch during the beta

- **Supabase Usage page.** File storage (1 GB on the free plan) fills
  first, from photos. The database (500 MB) will take much longer.
- **Groq usage.** The shared key is the one running cost. Lower
  `CHAT_DAILY_LIMIT` in Vercel if it climbs.
- **Resend.** The free plan's 100 emails a day are shared between password
  resets and feedback emails. Feedback emails stop for the day at 30.
- **Sentry issues and the feedback inbox.** The first testers will find
  what local testing could not.

## Decisions made without the owner, open to change

- **Guest mode is the default entry.** "Start your garage" goes straight
  into the app with no sign-up. The garage lives in the browser until the
  person makes an account, which offers to move it over.
- **The assistant is account-only** on the shared key. It is the main
  reason to sign up and the only feature with a running cost.
- **The assistant proposes, the person confirms.** Small changes save at
  once with an Undo; anything bigger shows a card to confirm.
- **Answers in a set order:** the person's garage, then the maker's manual
  facts stored with the stock model (with page numbers), then a web search
  (own keys only, with sources listed under the reply), then general
  knowledge, said plainly as general.
- **Locked history.** Notes and maintenance entries can be edited and
  deleted. Entries the app writes itself cannot. Deleting a rig deletes its
  history.
- **Removing a part asks first,** because the removal writes a history entry
  that cannot be deleted.
- **Navigation.** A sidebar on wide screens (it collapses to a rail), a top
  bar on tablets, a tab bar at the bottom on phones.
- **Button colours.** Red starts something, steel confirms it.
- **One logo everywhere:** the slanted red tile with a roof, speed lines and
  a wheel whose hub is a three-blade prop.
- **Sign-up nudges** are banners and short asks, one at a time, never
  pop-ups.
- **Password rule.** Eight characters minimum, no composition rules.
- **The copy says free** for the beta (free account, free daily messages).
  Revisit before any paid plan.

## Known gaps

- Photos are for accounts only and are not in the backup file.
- A guest garage is one browser on one device until it moves into an
  account.
- No automated browser tests in the repository. Flows were tested with
  scripts against a local stand-in for Supabase and Groq, not checked in.
- Browser stack traces in Sentry are minified. Uploading source maps would
  need a Sentry auth token in the build.
- The privacy policy and terms (`/privacy`, `/terms`, details in the `legal`
  block of `packages/core/src/brand.ts`) are plain-language documents for a
  free hobby service, not reviewed by a lawyer. Revisit them, and register
  the business name, before taking payments.

## Stock models and manuals

`packages/core/src/catalog/stock-models.json` lists 300+ popular models with
the parts they ship with and, where the maker publishes them, links to the
manual, exploded views and parts list, plus a few manual facts with page
numbers. Every entry comes from the maker's own page, recorded in `source`.
The monthly workflow re-reads those pages and opens an issue when a part,
a link or the lineup changes. It never edits the list. When someone adds a
rig by hand that is not listed, it is counted in `model_requests`; the
migration's comment has the query for the most-wanted models.

## The parts and brands catalog

`packages/core/src/catalog/` is also the single source for every suggestion
the forms make: the kinds of part (`part-kinds.ts`) and the brands
(`brands.ts`), across cars, trucks, crawlers, drones, planes, helicopters
and boats.

- It only suggests. The Make, Kind of part and Brand fields are searchable
  lists that still accept anything typed.
- To add a brand or a part kind, add one line to the matching file. The
  comment at the top of each file shows how, and the tests catch typos and
  duplicates.
- `popularBrands` at the bottom of `brands.ts` decides which names show
  first before anything is typed.

## More notes

- `docs/BETA.md`: the beta tag, feedback, analytics and inviting testers.
- `docs/PAYWALL-PLAN.md`: what may be paid later, and how the beta fits
  with it.
- `docs/SECURITY.md`: how free usage, keys and data are protected.
