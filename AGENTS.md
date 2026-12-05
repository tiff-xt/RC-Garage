# Notes for agents working on RC Fleets

RC Fleets (rcfleets.com) is a Next.js site where RC hobbyists track their
rigs, parts, specs, gear and history, with a chat assistant that reads and
writes the same data. Read this file before changing anything.

## Before every commit

Every change must pass all four. CI runs the same commands and blocks the
merge if any fail.

```sh
pnpm format   # Prettier, writes files
pnpm check    # lint + typecheck + unit tests + production build
pnpm a11y     # axe-core scan of every page and main dialog (needs the build)
```

| Gate          | What it enforces                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Lint          | ESLint flat config: typescript-eslint `strictTypeChecked`, `jsx-a11y` strict, `react-hooks` 7, Next rules. No warnings allowed.          |
| Types         | TypeScript strict in every package. No `any`, no `@ts-ignore`, no non-null `!` to silence an error.                                      |
| Tests         | Vitest in `packages/core` and `packages/db`. New logic in those packages needs a test.                                                   |
| Accessibility | WCAG 2.2 AA. `pnpm a11y` scans phone and desktop sizes in light and dark, and fails on any violation or on a page that scrolls sideways. |

`pnpm a11y` uses Playwright. Install its browser once with
`pnpm --filter @rc-fleets/web exec playwright install chromium`, or set
`CHROME_PATH` to an installed Chrome.

Do not weaken a gate to get a change through: no disabling lint rules, no
skipping tests, no removing pages from the scan. An `eslint-disable` needs a
comment saying why, as the existing ones do.

When you add a page or a dialog, add it to `apps/web/scripts/a11y.mjs`.

## Layout

```
apps/web        Next.js 16 App Router app: screens, API routes, the chat
packages/core   Brand config, Zod schemas, the garage service, selectors, tests
packages/db     Supabase repository, local-first sync, schema, tests
packages/ui     Shared React components and the theme (Tailwind v4)
supabase/       Database migrations, applied automatically on merge to main
docs/           Setup and decision notes (Supabase, offline, social login, beta)
```

Turborepo and pnpm workspaces. Node 22+, pnpm 10. React 19.

## Architecture rules

- **One way to change data.** `createGarageService(repo)` in
  `packages/core/src/services.ts` is the only place garage data is changed.
  Forms, the chat tools and imports all call it. Do not write to a
  repository or to Supabase from a component.
- **Two homes for a garage.** Guests use a memory repository mirrored to
  `localStorage`. Accounts use `RemoteGarageRepository`, which sends each
  transaction to the `apply_garage_ops` database function under row-level
  security. Every feature must work in both, unless it needs a server
  (photos, chat, sharing).
- **Read through selectors.** Screens get a snapshot from `useGarage()` and
  derive what they show with the pure functions in `packages/core`
  (`selectGarageRows`, `selectHistory`, `selectAttention`, `gearStats` and
  so on). Put new derived data there, with a test, not in a component.
- **Validation lives in Zod schemas** in `packages/core/src/schemas.ts`.
  Forms turn schema errors into field messages with `fieldErrorsFrom`.
- **Importing a list** (`/garage/import`, `/api/import`) follows the same
  idea: the model proposes rigs, `checkImportedRigs` in `packages/core`
  flags anything not found in the person's text, and nothing is saved until
  they confirm on the review screen. One import per account on the shared
  key, counted in `garage_imports`; unlimited with a key of their own.
- **Web search is for own keys only.** `ownSearchTools()` in
  `lib/assistant-model.ts` adds the provider's search tool when a person
  uses their own key. Never give the shared key a search tool: it would
  bill the site. Sources shown under a reply come from `collectSources()`
  in `packages/core`, which reads the search results, not the model's text.
- **The chat proposes, the service saves.** Tools in
  `apps/web/src/lib/assistant.ts` return proposals. `savesItself()` in
  `lib/chat-types.ts` decides which save at once with an Undo and which
  need a confirm card.

## Database migrations

- Files go in `supabase/migrations/` as `YYYYMMDDHHMMSS_name.sql` and run
  automatically when a pull request merges to main.
- They must be safe to run twice (`if not exists`, `create or replace`).
  `packages/db/src/remote-repository.test.ts` runs every migration twice.
- Never edit a migration that has merged. Add a new one.
- A migration that changes how data is saved re-creates the whole
  `apply_garage_ops` function: copy it from the latest migration that has
  it and change what you need.
- Old pages stay open in people's browsers. For a new column, `update_*`
  operations must keep the stored value when the key is missing, and row
  parsers must accept the column being absent.
- Say in the pull request that the migration has only been tested locally.

## UI rules

- **Reuse first.** Check `packages/ui` (Button, Dialog, Card, TextField,
  SelectField, FilterSelect, ComboboxField, Tabs, ChipGroup, Badge, Notice,
  toast) and `apps/web/src/components` before writing a new component.
- **Tailwind only**, with the theme tokens (`bg-surface`, `text-fg-muted`,
  `border-border`, `bg-brand`, `text-secondary`). No hard-coded colors in
  app code, no inline styles, no CSS modules.
- **Brand ("Pit Lane").** Asphalt, Chalk, Race Red and Steel. Red starts
  something, steel confirms it: the primary button is red, `variant="confirm"`
  is steel, destructive actions are outlined red.
- **Dense, not decorative.** The people using this are mechanical and want
  the information: compact rows, small buttons (`size="sm"`) inside cards
  and tables, no filler sections or oversized type inside the app.
- **Navigation.** App pages use the sidebar on wide screens (it collapses
  to a rail), the top bar on tablets and the bottom tab bar on phones.
  Marketing, legal and account pages use the top bar and the footer.
- **Success messages are toasts** (`toast()` from `@rc-fleets/ui`), not
  inline text. Errors stay next to the thing that failed.
- **Light and dark, phone and desktop.** Check all four before shipping.

## Accessibility rules

The scan catches a lot, not everything. Also hold to these:

- Every control has a visible label or an `aria-label`; icon-only buttons
  always have one.
- Use native elements (`button`, `a`, `select`, `dialog`, `label`). Do not
  put click handlers on a `div`.
- Everything works by keyboard, with the shared focus ring left visible.
- Text contrast is at least 4.5:1, in both themes. Do not dim text with
  opacity.
- Touch targets are at least 24px, and 44px for primary actions on phones.
- Headings go in order. One `h1` per page.
- Respect `prefers-reduced-motion`: use `motion-reduce:` for transitions.
- Status changes that are not toasts use `role="status"`.
- Anything clickable shows the pointer cursor. The theme sets this for
  native controls; add `cursor-pointer` to custom ones.

## Writing in the product

Plain language, sentence case, no jargon. Buttons say what happens ("Add
battery", "Save to history"). Name things as the hobbyist would: rig, pack,
parts bin. Errors say what went wrong and how to fix it.

## Money and secrets

- **Nothing may add a running cost** without the owner agreeing first. The
  site runs on free tiers (Vercel, Supabase, Groq, Resend, Amplitude). If a
  change could use paid usage, more storage or a new service, stop and ask.
- Never commit secrets. Server keys live in Vercel and Supabase settings
  and never get a `NEXT_PUBLIC_` name. The Supabase publishable key is the
  only key that belongs in client code.
- Users' own AI keys are never stored in the database.
- New tables need row-level security and only the grants they need. Counts
  that enforce a limit go in tables that can only be added to. See
  `docs/SECURITY.md`.

## Shipping

- Work on a branch and open a pull request against `main`. Describe what
  changed for a non-technical reader, any database change, and how it was
  tested.
- Merging to `main` deploys to production and applies migrations.
- Feature switches are environment variables, documented in `docs/`:
  `NEXT_PUBLIC_SOCIAL_LOGINS`, `NEXT_PUBLIC_OFFLINE`,
  `NEXT_PUBLIC_OFFLINE_SYNC`, `GROQ_API_KEY`, `NEXT_PUBLIC_SENTRY_DSN`,
  `RESEND_API_KEY` (feedback emails).
- **Error reports** go to Sentry (see `docs/ERRORS.md`). Errors only, no
  tracing or replays. Every report passes through `redactReport` in
  `packages/core`. Do not turn on tracing, replays or any data collection
  without the owner agreeing: it uses quota and can send personal data.

## Stock models and starter reminders

- `packages/core/src/catalog/stock-models.json` lists popular models and
  the parts they ship with (`models.ts` beside it reads the file), for the "Find your model" box on the new rig form. Only
  add a part the maker's own page names, record that page in `source`, and
  say which version it describes. Never fill a gap from memory: a missing
  part is fine, a wrong one is not. Traxxas pages are at traxxas.com and
  list every part. Arrma, Axial and Losi pages are at
  `horizonhobby.com/product/<item number>.html`.
- `packages/core/src/reminder-presets.ts` holds the one-tap reminders
  offered for each kind of rig. Keep to three or four per kind.
- First-run hints (`first-steps.tsx`, `backup-nudge.tsx`) remember being
  finished or dismissed with `lib/flags.ts`. Show one ask at a time.
- `scripts/check-stock-models.mjs` re-reads every model's source page and
  the makers' listing pages. The "Stock models check" workflow runs it on
  the 2nd of each month and opens an issue if a part has gone from a page
  or a new model is on sale. It never edits the list.
