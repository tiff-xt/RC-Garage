import { brand, vehicleTypes } from "@rc-garage/core";
import { Badge, buttonStyles, Card, SectionHeading } from "@rc-garage/ui";
import {
  IconArrowRight,
  IconHistory,
  IconHome,
  IconMessage,
  IconReplace,
  IconTool,
} from "@tabler/icons-react";
import Link from "next/link";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

const questions = [
  "Which ESC is in which truck?",
  "When did I last rebuild those diffs?",
  "What was I running before this setup felt off?",
];

const features = [
  {
    icon: IconHome,
    title: "One profile per rig",
    body: "Name, type, current parts and the specs you care about, for every vehicle you own.",
    badge: null,
  },
  {
    icon: IconHistory,
    title: "A dated log of every change",
    body: "Swap a part or edit a spec and the history writes itself, with what it replaced. Add maintenance and notes as you go.",
    badge: null,
  },
  {
    icon: IconMessage,
    title: "Ask instead of scroll",
    body: "Tell the assistant what you changed and it logs it. Ask what you ran last season and it answers from your own history.",
    badge: "With an account",
  },
];

const steps = [
  {
    title: "Add a rig",
    body: "Give it a name and a type. It takes about ten seconds.",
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

/** A static example of a rig profile, built from the real components. */
function ProfilePreview() {
  return (
    <figure className="w-full max-w-md justify-self-center lg:justify-self-end">
      <figcaption className="sr-only">Example of a rig profile</figcaption>
      <Card className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-4xl leading-none font-bold tracking-wide uppercase italic">
            XR5
          </p>
          <Badge tone="success">Logged</Badge>
        </div>
        <dl className="flex flex-col">
          <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
            <dt className="text-sm font-semibold tracking-wide text-fg-muted uppercase">
              ESC
            </dt>
            <dd className="font-semibold">Max4 ESC</dd>
          </div>
        </dl>
        <ul className="flex flex-col gap-4">
          <li className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
              <IconReplace aria-hidden className="size-5" />
            </span>
            <div>
              <p className="font-semibold">Installed Max4 ESC</p>
              <p className="text-sm text-fg-muted">Dec 2 · Part installed</p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
              <IconTool aria-hidden className="size-5" />
            </span>
            <div>
              <p className="font-semibold">Rebuilt the diffs</p>
              <p className="text-sm text-fg-muted">Nov 20 · Maintenance</p>
            </div>
          </li>
        </ul>
      </Card>
    </figure>
  );
}

export default function LandingPage() {
  return (
    <div className="flex flex-col">
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col items-start gap-6">
            <p className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
              For cars, crawlers, drones, planes and boats
            </p>
            <h1 className="font-display text-6xl leading-[0.95] font-bold tracking-wide uppercase italic sm:text-7xl">
              Every rig.
              <br />
              Every <span className="text-brand">wrench turn.</span>
            </h1>
            <p className="max-w-prose text-lg text-fg-muted">
              {brand.name} keeps a dated history of everything you change on
              every RC you own, so you always know what is fitted, what it
              replaced and when.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/garage" className={buttonStyles({ size: "lg" })}>
                Start your garage
                <IconArrowRight aria-hidden className="size-5" />
              </Link>
              <Link
                href="#how-it-works"
                className={buttonStyles({ variant: "ghost", size: "lg" })}
              >
                See how it works
              </Link>
            </div>
            <p className="text-[0.9375rem] text-fg-muted">
              No account needed. Your garage starts in this browser.
            </p>
          </div>
          <ProfilePreview />
        </div>
      </section>

      <section aria-labelledby="questions-heading" className="bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:px-6">
          <SectionHeading id="questions-heading">
            Sound familiar?
          </SectionHeading>
          <ul className="grid gap-4 sm:grid-cols-3">
            {questions.map((question) => (
              <li
                key={question}
                className="rounded-card bg-surface-raised p-5 text-lg font-medium"
              >
                &ldquo;{question}&rdquo;
              </li>
            ))}
          </ul>
          <p className="max-w-prose text-fg-muted">
            The answers usually live in your memory, a notes app and three
            different group chats. {brand.name} puts them in one place, per rig,
            with dates.
          </p>
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:px-6">
          <SectionHeading id="features-heading">What you get</SectionHeading>
          <ul className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => (
              <li key={feature.title}>
                <Card className="flex h-full flex-col gap-3">
                  <span className="flex size-11 items-center justify-center rounded-control bg-surface-raised">
                    <feature.icon aria-hidden className="size-6" />
                  </span>
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                  <p className="text-[0.9375rem] text-fg-muted">
                    {feature.body}
                  </p>
                  {feature.badge ? (
                    <Badge tone="info" className="mt-auto self-start">
                      {feature.badge}
                    </Badge>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="scroll-mt-4 bg-surface"
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:px-6">
          <SectionHeading id="how-heading">How it works</SectionHeading>
          <ol className="grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span
                  aria-hidden
                  className="font-display text-5xl leading-none font-bold text-fg-muted italic"
                >
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-[0.9375rem] text-fg-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="types-heading">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:px-6">
          <SectionHeading id="types-heading">
            Built for the whole fleet
          </SectionHeading>
          <ul className="flex flex-wrap gap-3">
            {vehicleTypes
              .filter((type) => type !== "other")
              .map((type) => {
                const TypeIcon = vehicleTypeIcons[type];
                return (
                  <li
                    key={type}
                    className="inline-flex items-center gap-2 rounded-control border border-border-strong px-4 py-2.5 font-semibold"
                  >
                    <TypeIcon aria-hidden className="size-5" />
                    {vehicleTypeLabels[type]}s
                  </li>
                );
              })}
          </ul>
          <p className="max-w-prose text-fg-muted">
            Each rig carries its own free-form specs, so a crawler can track
            gearing and tire foams while a quad tracks props and motor KV.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="start-heading"
        className="border-t border-border"
      >
        <div className="mx-auto flex max-w-5xl flex-col items-start gap-5 px-4 py-14 sm:px-6">
          <h2
            id="start-heading"
            className="font-display text-4xl leading-none font-bold tracking-wide uppercase italic sm:text-5xl"
          >
            Start the log today
          </h2>
          <p className="max-w-prose text-fg-muted">
            The best time to start a build log was the day you opened the box.
            The second best is your next wrench session.
          </p>
          <Link href="/garage" className={buttonStyles({ size: "lg" })}>
            Start your garage
            <IconArrowRight aria-hidden className="size-5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
