# Paywall plan and current state

Written 2 December 2026. This is a plan, not a commitment. Nothing in the
app charges money today, and nothing here has been promised to users.

## Where things stand today

Everything is free. There is no payment code, no plan or tier stored for
an account, and no limit that exists in order to sell an upgrade. The limits
that do exist are there to keep running costs at zero.

| Area                    | Today                                                                       |
| ----------------------- | --------------------------------------------------------------------------- |
| Rigs                    | Unlimited                                                                   |
| History                 | Unlimited entries, editable notes and maintenance                           |
| Parts and specs         | Unlimited                                                                   |
| Photos                  | 12 per rig, accounts only, shrunk in the browser before upload              |
| Chat assistant          | 20 messages per person per day on the shared free Groq quota                |
| Own AI key              | Groq, OpenAI, Anthropic or Google; no daily limit; user pays their provider |
| Sharing                 | Public read-only link per rig                                               |
| Backup                  | Download and load a backup file                                             |
| Guest mode              | Full garage in the browser, no account; no photos, chat or sharing          |
| Purchase and sell dates | Recorded and shown; nothing is calculated from them yet                     |

Running costs today are zero: Vercel Hobby, Supabase Free, Groq Free and
Amplitude Free, none with a card on file. Each refuses or pauses at its
limit instead of billing.

## The rule

Never put a price on something that was free and that people already rely
on. Charge for new things, and for use beyond a generous free amount.

## Planned free plan

- Up to **5 active rigs**. Sold rigs do not count
- Full history, parts and specs on those rigs
- A daily allowance of chat messages
- A set number of photos per rig
- Sharing, backup and guest mode
- Bringing your own AI key

Five rigs covers a casual hobbyist completely. The people who go past it,
collectors and racers with a shelf of vehicles, are the ones who get the
most from the app and are the most likely to pay for it.

## What could be paid

Ordered by how strong the case is.

1. **More than 5 rigs.** The simplest line to explain, and it tracks how
   much value someone gets.
2. **More chat.** A higher daily allowance or a better model, with no key
   of their own to manage. This is the one feature with a real cost per
   use, so it has to be limited or paid for either way.
3. **More photo storage.** More than 12 photos per rig, and video. Storage
   also costs money as it grows.
4. **Cost tracking.** What each rig has cost in parts, and what it sold
   for. The purchase and sell dates are the first step toward this.
5. **Maintenance reminders.** "Diff oil is due", by time or by runs logged.
6. **Sale sheets.** A polished page or PDF of a rig's full history for
   selling it. A documented history adds to a rig's resale value.

Not planned: ads. They would undercut a tool people trust with their
records.

Possible later, without charging users: affiliate links on parts. This
needs far more traffic than a beta has, and needs disclosure.

Prices are not decided. For scale: a few dollars a month is small next to
the price of one ESC, and this is a niche hobby tool, so the realistic aim
is side income.

## The beta

During the beta, rigs are unlimited and nothing is charged.

**Is unlimited rigs in beta a problem for a later 5-rig limit?** Only if
testers are surprised. Two things prevent that:

- **Say it early.** Tell testers at sign-up that the app is free during the
  beta, and that a free plan with a rig limit is planned for later.
- **Never take rigs away.** When the limit arrives, anyone over it keeps
  every rig they have, with full access. The limit only stops them adding
  more. Deleting or locking someone's records would break the rule above.

### Beta accounts and unlimited rigs: not announced

On 2 December 2026 the plan was for accounts created during the beta to
keep unlimited rigs, and the sign-up page said so for a few hours:

> RC Garage is free during the beta. A free plan with a rig limit is
> planned for later. Accounts created during the beta keep unlimited rigs.

That note was removed the same day, so the app now makes no public promise
about rig limits. Whether beta accounts keep unlimited rigs is open again
(see below).

Two things to keep in mind:

- Anyone who created an account while the note was showing was told they
  keep unlimited rigs. Treat that as a promise to those accounts. Supabase
  records when each account was created, and the note was live from the
  evening of 2 December 2026, Mountain Time, until this change was
  deployed.
- The principle from earlier in this section still holds whatever is
  decided: when a limit arrives, nobody loses rigs they already have.

### Decided: sold rigs do not count toward the limit

Decided 2 December 2026. A rig with a sell date is a record, not a rig in
the garage, so it does not count toward the 5. Keeping the history of
something you sold is never penalised. Sold rigs stay fully editable, and
the garage shows them apart from active rigs, in their own Sold section
with a quieter card.

When the limit is built, count rigs where the sell date is empty. Clearing
a sell date brings a rig back to active, so that step has to be checked
against the limit too, or it becomes a way around it.

**Decisions still open**

- Whether accounts created during the beta keep unlimited rigs, and
  whether to say anything about a future limit before it exists.
- The date the beta ends.

## Before any money is taken

- Register a business name. `RC Fleets` is a plain brand name today.
- Choose and set up a payment provider.
- Store each account's plan in the database, and enforce limits there, in
  the access rules, not only in the screens.
- Update the terms and privacy policy for payments, refunds and
  cancellation, and have a lawyer read them.
- Set up email that reaches everyone, for receipts and password resets.
- Decide what happens when someone stops paying: their data stays, and
  they return to the free limits without losing anything.

## How analytics feeds this

Usage analytics (see `docs/BETA.md`) answers the questions this plan rests
on: how many rigs people really add, how often they hit the chat limit,
whether sharing and photos get used. Check those numbers before fixing any
limit or price.
