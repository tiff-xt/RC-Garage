# Handoff notes

Where the MVP stands, what is waiting on the owner, and decisions that were
made on her behalf and can be overruled.

## Blocked on the owner

Nothing below was started, because each needs an account only she can create
or could lead to charges.

1. **GitHub repository.** Create it, push, and rewrite the commit author.
2. **Supabase setup.** The integration is written. Follow
   `docs/SUPABASE.md`: run the setup SQL, set the redirect addresses and
   the two environment variables, then try the account flow for real.
   Public sign-up also needs a custom SMTP provider for email.
3. **Groq key.** Chat is built and switches on when `GROQ_API_KEY` is set
   and `0003_chat.sql` has been run. See "Switching on chat" in
   `docs/SUPABASE.md`. It has only been tested against a stand-in model,
   so try it for real once the key is in.
4. **Vercel project and domain.** Unblocks a public URL.
5. **Privacy policy and terms.** Live at `/privacy` and `/terms`, with the
   details in the `legal` block of `packages/core/src/brand.ts`. They are
   plain-language documents for a free hobby service and have not been
   reviewed by a lawyer. Revisit them, and register the business name,
   before taking payments.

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
- **Button colours.** Red starts something (Start your garage, Add rig,
  Log something). Steel confirms something (save and submit buttons in
  forms and dialogs).
- **Logging on a rig.** A floating "Log something" button opens the log
  forms in a dialog, from anywhere on the rig page.
- **Sign-up nudges.** A guest-mode banner on every app screen, a stronger
  prompt on the history page from five entries, the settings page, and the
  chat page. No pop-ups.
- **Password rule.** Eight characters minimum, no composition rules.
- **No pricing claims.** The copy never says "free", since pricing is
  undecided.

## Known gaps inside the MVP

- Photos are for accounts only, are not included in the backup file, and
  are not shown on the garage list yet.
- A guest garage is one browser on one device. The backup file in Settings
  is the only way to move it until accounts exist.
- No automated browser tests in the repository. The flows were tested by
  hand-written scripts that are not checked in.
- The marketing page has no product screenshots or social preview image.

## Beta and business

- `docs/BETA.md`: the Beta tag, feedback, analytics, and what to sort out
  before inviting testers.
- `docs/PAYWALL-PLAN.md`: what is free today, what may be paid later, and
  how the beta fits with a future free limit of 5 rigs.

## The parts and brands catalog

`packages/core/src/catalog/` is the single source for every suggestion the
forms make: the kinds of part (`part-kinds.ts`) and the brands (`brands.ts`),
across cars, trucks, crawlers, drones, planes, helicopters and boats.

- It only suggests. The Make, Kind of part and Brand fields are searchable
  lists that still accept anything typed, because no list keeps up with
  the hobby.
- To add a brand or a part kind, add one line to the matching file. The
  comment at the top of each file shows how, and the tests catch typos and
  duplicates.
- `popularBrands` at the bottom of `brands.ts` decides which names show
  first before anything is typed. It is a judgement call, so adjust it.
- A part's brand is stored separately from its name, so it can later be
  used for things like totals by brand.
