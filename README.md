# RC Fleets

**Wrench now. Remember later.**

A garage for RC hobbyists: every rig you own, what's fitted to it, its specs,
your batteries and spare parts, and a dated history of every change. An
assistant reads and writes the same garage, so "ran 3 packs on the Kraton
with 6S #1" becomes a log entry you confirm with one tap.

Cars, trucks, crawlers, drones, planes, helicopters and boats. Live at
[rcfleets.com](https://www.rcfleets.com), in beta.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
  <img alt="The RC Fleets home page: Wrench now. Remember later." src="docs/screenshots/home-light.png">
</picture>

## What it does

|                 |                                                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Garage**      | Every rig with what needs attention first. Pick a popular model and its stock parts fill in, or paste a messy list and the assistant turns it into rigs for review.                                                     |
| **Rig profile** | Fitted parts, specs, reminders by packs or days, to-dos, photos, the maker's manual and exploded views, a cost total, and a shareable build card.                                                                       |
| **History**     | Every run, part swap and fix across all rigs, dated, searchable and downloadable as CSV. Entries the app writes itself are locked so the log stays honest.                                                              |
| **Gear**        | Batteries that count their own cycles when you log a run, and a parts bin where removed parts keep their story.                                                                                                         |
| **Assistant**   | Log runs and changes by typing them, or ask about your garage. It proposes, you confirm. Free daily messages on the shared key, or unlimited with your own AI key, which can also search the web and lists its sources. |
| **Guest mode**  | No sign-up needed: the garage lives in your browser. Make an account to sync it, back it up and use the assistant.                                                                                                      |

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/garage-dark.png">
        <img alt="Garage: rig cards with packs, parts and last run, and a needs-attention list" src="docs/screenshots/garage-light.png">
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/rig-dark.png">
        <img alt="Rig profile: reminders, to-dos and the rig's dated history" src="docs/screenshots/rig-light.png">
      </picture>
    </td>
  </tr>
  <tr>
    <td>
      <img alt="The assistant preparing a run log for the person to confirm" src="docs/screenshots/chat-light.png">
    </td>
    <td>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/history-dark.png">
        <img alt="History: every change across all rigs, with filters and CSV download" src="docs/screenshots/history-light.png">
      </picture>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/gear-dark.png">
        <img alt="Gear: batteries with cycle counts and the parts bin" src="docs/screenshots/gear-light.png">
      </picture>
    </td>
  </tr>
</table>

Screenshots come from a local build with sample data. They follow your
GitHub theme.

## Getting started

Requires Node 22+ and pnpm 10.

```sh
pnpm install
pnpm dev        # http://localhost:3000
```

Nothing has to be configured. With no environment variables the app runs in
guest mode, and the account screens say accounts aren't open. Copy
`apps/web/.env.example` to `apps/web/.env.local` to switch things on.

| Variable                                                           | Switches on                                                                   |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Accounts, sync, photos, sharing ([docs/SUPABASE.md](docs/SUPABASE.md))        |
| `GROQ_API_KEY` (server only), `GROQ_MODEL`, `CHAT_DAILY_LIMIT`     | The assistant on the shared free key                                          |
| `NEXT_PUBLIC_SOCIAL_LOGINS`                                        | Sign in with Google and others ([docs/SOCIAL-LOGIN.md](docs/SOCIAL-LOGIN.md)) |
| `NEXT_PUBLIC_SENTRY_DSN`                                           | Redacted error reports ([docs/ERRORS.md](docs/ERRORS.md))                     |
| `NEXT_PUBLIC_AMPLITUDE_API_KEY`                                    | Usage analytics                                                               |
| `NEXT_PUBLIC_OFFLINE`, `NEXT_PUBLIC_OFFLINE_SYNC`                  | Offline pages and offline sync ([docs/OFFLINE.md](docs/OFFLINE.md))           |

## Commands

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev`       | Run the web app in development                                       |
| `pnpm build`     | Production build                                                     |
| `pnpm lint`      | ESLint, including strict accessibility rules                         |
| `pnpm typecheck` | Strict TypeScript across every package                               |
| `pnpm test`      | Unit tests (Vitest)                                                  |
| `pnpm check`     | All of the above, as CI runs them                                    |
| `pnpm a11y`      | axe scan of every page and dialog, phone and desktop, light and dark |
| `pnpm format`    | Prettier                                                             |

Agents and contributors: read [AGENTS.md](AGENTS.md) first. It lists the
checks every change must pass and the rules of the codebase.

## Stack

Next.js 16 (App Router) and React 19, TypeScript, Tailwind CSS v4, Zod,
Supabase (Postgres, auth, storage), the Vercel AI SDK with Groq (shared key)
or the person's own OpenAI, Anthropic, Google or Groq key, Sentry, Amplitude.
Hosted on Vercel. A Turborepo and pnpm monorepo.

```
apps/web        Next.js app: screens, API routes (/api/chat, /api/import), the assistant
packages/core   Brand config, Zod schemas, the garage service, selectors, stock models, tests
packages/db     Supabase repository, local-first sync, tests
packages/ui     Shared components and the theme (Tailwind v4)
supabase/       Database migrations, applied automatically on merge to main
docs/           Setup notes and decisions
```

## How it fits together

- **One way to change data.** `createGarageService` in `packages/core` is the
  only place garage data changes. Forms, imports and the assistant's tools
  all call it.
- **History writes itself.** Every change writes a dated event in the same
  transaction, so a rig's profile and its log can't disagree.
- **Two homes for a garage.** Guests use a memory repository mirrored to
  `localStorage`. Accounts use `RemoteGarageRepository`, which sends each
  change to one database function under row-level security. A guest garage
  can move into an account on first sign-in.
- **The assistant proposes, the service saves.** The model never writes to
  the database. It returns proposals the person confirms, or that save at
  once with an Undo for small changes.
- **Trust in answers.** The assistant answers from the person's garage first,
  then the maker's manual facts stored with each stock model, then (own keys
  only) the web, naming its sources. Links shown under a reply come from the
  search results, not the model's text.
- **Free tiers, guarded.** The shared AI key has a per-person daily limit
  counted in tables that can only be added to. People's own AI keys are
  never stored. See [docs/SECURITY.md](docs/SECURITY.md).
- **Stock models.** `packages/core/src/catalog/stock-models.json` lists
  popular models, the parts they ship with, and links to their manuals, each
  from the maker's own page. A monthly workflow checks the pages and opens an
  issue when something changes.
- **Brand in one place.** The name and tagline live in
  `packages/core/src/brand.ts`, and colours, fonts and radii in
  `packages/ui/src/theme.css` as tokens with light and dark values.

## Accessibility

WCAG 2.2 AA is a build gate, not a goal. `jsx-a11y` runs in strict mode, and
`pnpm a11y` scans every page and main dialog at phone and desktop sizes in
both themes; CI fails on any violation or sideways scroll. Text contrast is
at least 4.5:1, targets are at least 24px (44px for primary actions on
phones), everything works by keyboard, and motion respects
`prefers-reduced-motion`.

## Docs

| File                                         | What's in it                                |
| -------------------------------------------- | ------------------------------------------- |
| [AGENTS.md](AGENTS.md)                       | Rules and checks for every change           |
| [docs/SUPABASE.md](docs/SUPABASE.md)         | Database, auth and email setup              |
| [docs/SECURITY.md](docs/SECURITY.md)         | How free usage, keys and data are protected |
| [docs/SOCIAL-LOGIN.md](docs/SOCIAL-LOGIN.md) | Google and other sign-ins                   |
| [docs/ERRORS.md](docs/ERRORS.md)             | Error reports with Sentry                   |
| [docs/OFFLINE.md](docs/OFFLINE.md)           | Offline pages and sync                      |
| [docs/BETA.md](docs/BETA.md)                 | Beta plan and feedback                      |
| [docs/PAYWALL-PLAN.md](docs/PAYWALL-PLAN.md) | Ideas for paid plans, not built             |
