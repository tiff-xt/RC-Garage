# RC Fleets

A hub for RC hobbyists to keep track of their rigs: what each one is, what is
fitted to it, and a full history of every change. Covers cars, trucks,
crawlers, drones, planes, helicopters and boats.

Live at [rcfleets.com](https://www.rcfleets.com).

## Getting started

Requires Node 22+ and pnpm 10.

```sh
pnpm install
pnpm dev        # http://localhost:3000
```

No environment variables are needed yet. With nothing configured the app runs
in guest mode, with each visitor's garage saved in their own browser.

## Commands

| Command          | What it does                           |
| ---------------- | -------------------------------------- |
| `pnpm dev`       | Run the web app in development         |
| `pnpm build`     | Production build                       |
| `pnpm lint`      | ESLint, including accessibility rules  |
| `pnpm typecheck` | Strict TypeScript across every package |
| `pnpm test`      | Unit tests                             |
| `pnpm check`     | All of the above, as CI runs them      |
| `pnpm a11y`      | Accessibility scan of the built app    |
| `pnpm format`    | Prettier                               |

Agents and contributors: read [AGENTS.md](AGENTS.md) first. It lists the
checks every change must pass and the rules of the codebase.

## Layout

```
apps/web        Next.js app (App Router): screens, server actions
packages/core   Brand config, Zod schemas, repository interface, garage service
packages/db     Drizzle schema for Postgres
packages/ui     Shared React components and the brand theme (Tailwind v4)
```

## Screens

| Route                                 | What it is                                            |
| ------------------------------------- | ----------------------------------------------------- |
| `/`                                   | Marketing landing page                                |
| `/garage`                             | Rig list with search and first-run onboarding         |
| `/garage/new`, `/garage/[id]/edit`    | Add and edit a rig, including free-form specs         |
| `/garage/[id]`                        | Rig profile: parts, specs, log forms, dated history   |
| `/history`                            | Every change across all rigs, with filters and CSV    |
| `/chat`                               | The assistant; needs an account                       |
| `/settings`                           | Backup download, backup import, delete all data       |
| `/login`, `/signup`                   | Account screens (validation only until auth is wired) |
| `/reset-password`, `/update-password` | Password reset request and new-password screens       |

## How it fits together

- **One service layer.** `createGarageService` in `packages/core` is the only
  way garage data is changed. Forms call it today; API routes and AI chat
  tools will call the same functions.
- **History writes itself.** Every change writes a dated event in the same
  transaction as the change, so a rig's profile and its log cannot disagree.
  Notes and maintenance entries a person writes can be corrected or deleted;
  entries the app records itself are locked.
- **Guest mode.** With no account, the garage is kept in the browser's
  `localStorage` (`apps/web/src/lib/garage-store.ts`). It costs nothing to
  run and is the default way in. Screens read it through `useGarage()` and
  the pure selectors in `packages/core/src/selectors.ts`.
- **Swappable storage.** The service depends on the `GarageRepository`
  interface. Guest mode uses `MemoryGarageRepository` mirrored to the
  browser. Signed-in people use `RemoteGarageRepository` in `packages/db`,
  backed by Supabase, and the app offers to move a guest garage into the
  account on first sign-in.
- **Swappable auth.** The account screens depend on the `AuthClient`
  interface in `apps/web/src/lib/auth.ts`, implemented on Supabase Auth.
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

| Piece               | Status                                                      |
| ------------------- | ----------------------------------------------------------- |
| Database (Supabase) | Integration written; see `docs/SUPABASE.md` to switch it on |
| Sign-in             | Built on Supabase Auth; open once the environment is set    |
| AI chat             | Built on Groq; off until `GROQ_API_KEY` is set              |
| Photos              | Not started; needs file storage                             |
| Hosting (Vercel)    | Not set up                                                  |
| CI                  | Workflow in `.github/workflows/ci.yml`, runs once pushed    |

See `apps/web/.env.example` for the variables these will need, and
`docs/HANDOFF.md` for open decisions.
