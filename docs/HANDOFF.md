# Handoff notes

Where the MVP stands, what is waiting on the owner, and decisions that were
made on her behalf and can be overruled.

## Blocked on the owner

Nothing below was started, because each needs an account only she can create
or could lead to charges.

1. **GitHub repository.** Create it, push, and rewrite the commit author.
2. **Supabase project.** Unblocks the database, sign-in and photo storage.
   Needs: project URL, anon key, database URL. Then: run the first Drizzle
   migration, write the Postgres `GarageRepository`, write the Supabase
   `AuthClient`, add row-level security so people only see their own rigs,
   and import a guest garage on first sign-in.
3. **AI provider key.** Unblocks chat. Needs a decision on provider and a
   per-user daily limit before it is switched on for anyone.
4. **Vercel project and domain.** Unblocks a public URL.
5. **Privacy policy and terms.** Drafted at `/privacy` and `/terms`. Fill in
   the five values under `legal` in `packages/core/src/brand.ts` and the one
   highlighted sentence about the AI provider in the privacy policy. The
   pages show a draft notice until no placeholders are left. They have not
   been reviewed by a lawyer.

## Decisions made without her, open to change

- **Guest mode is the default entry.** "Start your garage" on the landing
  page goes straight into the app with no sign-up.
- **Chat is account-only.** It is the main reason to sign up and the only
  feature with a running cost.
- **Locked history.** Notes and maintenance entries can be edited and
  deleted. Automatic entries cannot. Deleting a rig deletes its history.
- **Removing a part asks first.** The control is a red trash icon, and the
  removal writes a history entry that cannot be deleted, so a stray tap
  would leave a permanent wrong entry.
- **Navigation.** Garage, History and Chat are pills in the header on wide
  screens and a tab bar at the bottom on phones. Settings, the theme switch
  and the account links sit in the header from 768px up, and in the More
  menu below that.
- **Landing page demo.** The bench on the landing page is a self-contained
  demo with made-up part names. Nothing it does is saved.
- **Sign-up nudges.** A guest-mode banner on every app screen, a stronger
  prompt on the history page from five entries, the settings page, and the
  chat page. No pop-ups.
- **Password rule.** Eight characters minimum, no composition rules.
- **No pricing claims.** The copy never says "free", since pricing is
  undecided.

## Known gaps inside the MVP

- No photos on rigs.
- A guest garage is one browser on one device. The backup file in Settings
  is the only way to move it until accounts exist.
- No automated browser tests in the repository. The flows were tested by
  hand-written scripts that are not checked in.
- The marketing page has no product screenshots or social preview image.
