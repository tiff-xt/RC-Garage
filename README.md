# RC Garage

A hub for RC hobbyists to keep track of their rigs: what each one is, what is
fitted to it, and a full history of every change. Covers cars, trucks,
crawlers, drones, planes, helicopters and boats.

## Getting started

Requires Node 22+ and pnpm 10.

```sh
pnpm install
pnpm dev        # http://localhost:3000
```

No environment variables are needed yet. With nothing configured the app runs
on in-memory sample data, which resets when the server restarts.

## Commands

| Command          | What it does                           |
| ---------------- | -------------------------------------- |
| `pnpm dev`       | Run the web app in development         |
| `pnpm build`     | Production build                       |
| `pnpm lint`      | ESLint, including accessibility rules  |
| `pnpm typecheck` | Strict TypeScript across every package |
| `pnpm test`      | Unit tests                             |
| `pnpm check`     | All of the above, as CI runs them      |
| `pnpm format`    | Prettier                               |

## Layout

```
apps/web        Next.js app (App Router): screens, server actions
packages/core   Brand config, Zod schemas, repository interface, garage service
packages/db     Drizzle schema for Postgres
packages/ui     Shared React components and the brand theme (Tailwind v4)
```

## How it fits together

- **One service layer.** `createGarageService` in `packages/core` is the only
  way garage data is read or changed. Forms call it today; API routes and AI
  chat tools will call the same functions.
- **Append-only history.** Every change writes an event in the same
  transaction as the change itself, so a rig's profile and its log cannot
  disagree. Events are never edited or deleted.
- **Swappable storage.** The service depends on the `GarageRepository`
  interface. `MemoryGarageRepository` backs it for now; a Postgres version
  slots in at `apps/web/src/lib/garage.ts` with no UI changes.
- **Brand in one place.** The product name lives in
  `packages/core/src/brand.ts`. Colours, fonts and radii live in
  `packages/ui/src/theme.css` as semantic tokens with light and dark values.
  Components use names like `bg-surface` and `text-fg-muted`, never hex
  values or `dark:` variants.

## Accessibility

- ESLint runs `jsx-a11y` in strict mode on every React file.
- Colour pairs in the theme meet WCAG AA contrast in both themes. Small red
  text uses `text-brand-text`, not `text-brand`.
- Interactive targets are at least 44px. There is a skip link, a visible
  focus ring, and reduced-motion support.
- Errors and statuses use an icon and wording, never colour alone.

## Not connected yet

| Piece               | Status                                                    |
| ------------------- | --------------------------------------------------------- |
| Database (Supabase) | Schema written in `packages/db`; no project or migrations |
| Sign-in             | Not started; a fixed demo owner id stands in              |
| AI chat             | Chat screen exists; no provider or tools wired up         |
| Hosting (Vercel)    | Not set up                                                |
| CI                  | Workflow in `.github/workflows/ci.yml`, runs once pushed  |

See `apps/web/.env.example` for the variables these will need.
