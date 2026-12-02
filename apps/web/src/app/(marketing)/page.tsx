import { brand, vehicleTypes } from "@rc-garage/core";
import { Badge, buttonStyles } from "@rc-garage/ui";
import {
  IconHistory,
  IconReplace,
  IconTool,
  type Icon,
} from "@tabler/icons-react";
import Link from "next/link";
import { Workbench } from "@/components/workbench";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

/*
 * The page is a walk through a garage: the bay door rolls up on a rig you
 * can work on, then the pegboard wall, the logbook, the lane and the lot.
 * Sections are divided by painted floor lines instead of boxes.
 */

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const sectionTitle =
  "font-display text-5xl leading-[0.95] font-bold tracking-wide uppercase italic sm:text-6xl";

const tags = [
  { text: "Which ESC is in which truck?", tilt: "-rotate-2" },
  { text: "When did I last rebuild those diffs?", tilt: "rotate-1" },
  { text: "What was I running before it felt off?", tilt: "-rotate-1" },
];

interface LogLine {
  icon: Icon;
  summary: string;
  detail: string;
  date: string;
  fromChat?: boolean;
}

const logbook: { month: string; lines: LogLine[] }[] = [
  {
    month: "December",
    lines: [
      {
        icon: IconReplace,
        summary: "Installed Max4 ESC (esc)",
        detail: "Replaced the stock ESC",
        date: "Dec 2",
        fromChat: true,
      },
      {
        icon: IconHistory,
        summary: "Changed spec: Gearing",
        detail: "From “20T pinion” to “22T pinion”",
        date: "Dec 2",
      },
    ],
  },
  {
    month: "November",
    lines: [
      {
        icon: IconTool,
        summary: "Rebuilt the diffs",
        detail: "Fresh oil front and rear",
        date: "Nov 20",
      },
      {
        icon: IconReplace,
        summary: "Installed Belted tires (tires)",
        detail: "Replaced Street tires",
        date: "Nov 8",
      },
    ],
  },
];

const notes = [
  {
    title: "The log writes itself",
    body: "Swap a part or change a spec and the entry appears with the date and what it replaced. You only type the things an app cannot know, like maintenance.",
  },
  {
    title: "One profile for each rig",
    body: "What is fitted right now, the specs you care about, and your notes, for every vehicle you own.",
  },
  {
    title: "Ask it later",
    body: "With an account, tell the assistant what you changed and it logs it for you. Ask what you ran last season and it answers from your own history.",
  },
];

const steps = [
  {
    title: "Park a rig",
    body: "Give it a name and a type. That is enough to start.",
  },
  {
    title: "Log what you change",
    body: "New ESC, fresh diff oil, a bent hinge pin. One line each, dated.",
  },
  {
    title: "Look it up later",
    body: "Search by rig, by kind of change or by keyword, months or years on.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex flex-col">
      {/* The bay. The header is clear here, so pull the section up under it. */}
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div
          aria-hidden
          className="door-slats pointer-events-none absolute inset-0 z-30 animate-door-up motion-reduce:hidden"
        >
          <div className="hazard absolute inset-x-0 bottom-0 h-4" />
        </div>
        {/* Shop lights: soft pools of colour for the glass bench to sit over. */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/3 -right-40 size-[38rem] rounded-full bg-brand/25 blur-[120px]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 -left-40 size-[30rem] rounded-full bg-secondary/20 blur-[120px]"
        />
        <div
          className={`${container} relative flex min-h-[calc(100dvh-4rem)] flex-col justify-center gap-10 py-12 sm:py-16`}
        >
          <div className="flex flex-col items-start gap-5">
            <h1 className="font-display text-[clamp(3.5rem,11.5vw,8rem)] leading-[0.86] font-bold tracking-wide uppercase italic">
              Every rig.
              <br />
              Every wrench turn.
            </h1>
            <p className="max-w-xl text-lg text-fg-muted sm:text-xl">
              {brand.name} keeps a dated history of everything you change on
              every RC you own. There is a rig on the bench below. Go ahead,
              change something.
            </p>
          </div>
          <Workbench />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/garage" className={buttonStyles({ size: "lg" })}>
              Start your garage
            </Link>
            <p className="text-[0.9375rem] text-fg-muted">
              No account needed. It starts in this browser.
            </p>
          </div>
        </div>
        <div aria-hidden className="hazard h-3" />
      </section>

      {/* The wall */}
      <section aria-labelledby="wall-heading" className="pegboard">
        <div className={`${container} flex flex-col gap-10 py-20 sm:py-28`}>
          <h2 id="wall-heading" className={sectionTitle}>
            Sound familiar?
          </h2>
          <ul className="flex flex-col gap-6 md:flex-row md:items-start">
            {tags.map((tag) => (
              <li
                key={tag.text}
                className={`${tag.tilt} flex flex-1 flex-col gap-4 rounded-card bg-surface p-6 shadow-card transition-transform duration-300 hover:rotate-0`}
              >
                <span
                  aria-hidden
                  className="size-4 rounded-full bg-bg ring-1 ring-line"
                />
                <p className="text-2xl leading-snug font-semibold">
                  {tag.text}
                </p>
              </li>
            ))}
          </ul>
          <p className="max-w-xl text-lg text-fg-muted">
            The answers usually live in your head, a notes app and three group
            chats. Here they live with the rig, with a date on each.
          </p>
        </div>
      </section>

      {/* The logbook */}
      <section
        aria-labelledby="logbook-heading"
        className="border-t-2 border-line"
      >
        <div
          className={`${container} grid gap-12 py-20 sm:py-28 lg:grid-cols-[5fr_6fr] lg:gap-16`}
        >
          <div className="flex flex-col gap-10 lg:sticky lg:top-28 lg:self-start">
            <h2 id="logbook-heading" className={sectionTitle}>
              A logbook for every rig
            </h2>
            <dl className="flex flex-col gap-8">
              {notes.map((note) => (
                <div key={note.title} className="flex flex-col gap-2">
                  <dt className="text-xl font-semibold">{note.title}</dt>
                  <dd className="max-w-md text-fg-muted">{note.body}</dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-8">
            <figcaption className="flex items-center justify-between gap-3 border-b border-border pb-5">
              <span className="font-display text-4xl leading-none font-bold tracking-wide uppercase italic">
                XR5
              </span>
              <span className="text-sm text-fg-muted">Example history</span>
            </figcaption>
            {logbook.map((group) => (
              <div key={group.month} className="pt-6">
                <p className="mb-4 text-sm font-semibold text-fg-muted">
                  {group.month}
                </p>
                <ul className="flex flex-col">
                  {group.lines.map((line) => (
                    <li
                      key={line.summary}
                      className="relative flex gap-4 pb-6 last:pb-0"
                    >
                      <span
                        aria-hidden
                        className="absolute top-10 bottom-0 left-5 w-px bg-line [li:last-child>&]:hidden"
                      />
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised">
                        <line.icon aria-hidden className="size-5" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="font-semibold">{line.summary}</p>
                        <p className="text-[0.9375rem] text-fg-muted">
                          {line.detail}
                        </p>
                        {line.fromChat ? (
                          <Badge tone="info" className="mt-1 self-start">
                            Logged from chat
                          </Badge>
                        ) : null}
                      </div>
                      <p className="shrink-0 text-sm text-fg-muted">
                        {line.date}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </figure>
        </div>
      </section>

      {/* The lane */}
      <section
        id="how-it-works"
        aria-labelledby="lane-heading"
        className="scroll-mt-16 border-t-2 border-line bg-surface"
      >
        <div className={`${container} flex flex-col gap-12 py-20 sm:py-28`}>
          <h2 id="lane-heading" className={sectionTitle}>
            Three stops
          </h2>
          <div className="relative">
            <span
              aria-hidden
              className="absolute top-12 right-0 left-0 hidden border-t-4 border-dashed border-line md:block"
            />
            <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map((step, index) => (
                <li key={step.title} className="relative flex flex-col gap-3">
                  <span
                    aria-hidden
                    className="w-fit bg-surface pr-5 font-display text-8xl leading-none font-bold italic"
                  >
                    {index + 1}
                  </span>
                  <h3 className="text-2xl font-semibold">{step.title}</h3>
                  <p className="max-w-xs text-fg-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* The lot */}
      <section aria-labelledby="lot-heading" className="border-t-2 border-line">
        <div className={`${container} flex flex-col gap-10 py-20 sm:py-28`}>
          <div className="flex flex-col gap-4">
            <h2 id="lot-heading" className={sectionTitle}>
              Room for the whole fleet
            </h2>
            <p className="max-w-xl text-lg text-fg-muted">
              Every rig carries its own specs, so a crawler can track gearing
              and tire foams while a quad tracks props and motor KV.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-y-8 sm:grid-cols-4">
            {vehicleTypes.map((type) => {
              const TypeIcon = vehicleTypeIcons[type];
              return (
                // Each cell is a parking bay: one painted line on its left.
                <li
                  key={type}
                  className="flex min-h-36 flex-col justify-between gap-6 border-l-4 border-line px-5 py-2"
                >
                  <TypeIcon aria-hidden className="size-10" stroke={1.5} />
                  <span className="font-display text-3xl leading-none font-semibold tracking-wide uppercase">
                    {type === "other"
                      ? "Anything else"
                      : `${vehicleTypeLabels[type]}s`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* The way in */}
      <section aria-labelledby="start-heading" className="bg-surface">
        <div aria-hidden className="hazard h-3" />
        <div
          className={`${container} flex flex-col items-start gap-6 py-20 sm:py-28`}
        >
          <h2
            id="start-heading"
            className="font-display text-[clamp(3rem,9vw,6.5rem)] leading-[0.9] font-bold tracking-wide uppercase italic"
          >
            The bay is open
          </h2>
          <p className="max-w-xl text-lg text-fg-muted">
            The best time to start a build log was the day you opened the box.
            The second best is your next wrench session.
          </p>
          <Link href="/garage" className={buttonStyles({ size: "lg" })}>
            Start your garage
          </Link>
        </div>
      </section>
    </div>
  );
}
