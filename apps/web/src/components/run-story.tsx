"use client";

import { Badge, cn, LogoMark } from "@rc-fleets/ui";
import {
  IconBattery3,
  IconCircleCheck,
  IconHistory,
  IconHome,
  IconMessage,
  IconReplace,
  IconSend2,
  IconTool,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/*
 * One run, logged, told in three beats as the page scrolls: the message is
 * typed and confirmed in the chat on a phone, the entry lands in the rig's
 * history beside it, then the phone opens out into a laptop showing the
 * same history with room to spare.
 *
 * On wide screens with motion allowed, a stage stays pinned while the
 * captions advance with the scroll. Everywhere else (phones, reduced
 * motion) each beat is a still picture under its caption. The pictures are
 * drawn in HTML with the app's own styles, so they follow the theme.
 */

const said = "I ran 3 packs today with 6S #1";

const steps = [
  {
    title: "Say it",
    body: "Tell the assistant what you did, the way you would text a friend. It drafts the entry with the packs and the battery, and you confirm.",
  },
  {
    title: "It is logged, with a date",
    body: "The run lands in the rig’s history with today’s date, above every part swap and rebuild before it.",
  },
  {
    title: "More room at the bench",
    body: "On a laptop the same history spreads out, with your rigs, gear and chat a click away.",
  },
] as const;

/** What the scene shows at one point of the scroll. */
interface Beat {
  /** The caption being told. */
  step: 0 | 1 | 2;
  /** Letters of the message typed so far. */
  typed: number;
  sent: boolean;
  replied: boolean;
  saved: boolean;
  /** The entry is in the history beside the phone. */
  logged: boolean;
  /** The phone has opened out into a laptop. */
  laptop: boolean;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The scene at a point from 0 (start of the story) to 1 (the end). */
function beatAt(progress: number): Beat {
  return {
    step: progress < 0.42 ? 0 : progress < 0.7 ? 1 : 2,
    typed: Math.round(clamp((progress - 0.04) / 0.14) * said.length),
    sent: progress >= 0.2,
    replied: progress >= 0.26,
    saved: progress >= 0.35,
    logged: progress >= 0.46,
    laptop: progress >= 0.74,
  };
}

const sameBeat = (a: Beat, b: Beat) =>
  a.step === b.step &&
  a.typed === b.typed &&
  a.sent === b.sent &&
  a.replied === b.replied &&
  a.saved === b.saved &&
  a.logged === b.logged &&
  a.laptop === b.laptop;

/** The still picture for each caption. */
const stills = [beatAt(0.4), beatAt(0.6), beatAt(1)] as const;

interface Line {
  icon: Icon;
  summary: string;
  detail: string;
  date: string;
}

// Entries already in the history, under the run being logged.
const diffOil: Line = {
  icon: IconTool,
  summary: "Changed diff oil",
  detail: "Kraton 6S · 60k front, 100k center",
  date: "Dec 1",
};
const newEsc: Line = {
  icon: IconReplace,
  summary: "Installed Hobbywing Max6",
  detail: "Kraton 6S · Replaced Spektrum Firma 150A",
  date: "Nov 22",
};
const diffs: Line = {
  icon: IconTool,
  summary: "Rebuilt the diffs",
  detail: "XR5 · Fresh oil front and rear",
  date: "Nov 20",
};

/* ---------------------------------------------------------------- Screens */

/** The chat on the rig's page, as it looks on a phone. */
function ChatScreen({ beat, still }: { beat: Beat; still: boolean }) {
  const enter = still ? "" : "animate-log-in motion-reduce:animate-none";
  const typing = !beat.sent && beat.typed > 0;
  return (
    <div className="flex h-full flex-col bg-bg pt-10 text-sm text-fg">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 pb-3">
        <p className="font-display text-lg leading-none font-semibold tracking-wide uppercase">
          Ask about Kraton 6S
        </p>
        <span className="flex size-8 items-center justify-center rounded-full border border-control">
          <IconX className="size-4" />
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pt-4">
        {beat.sent ? (
          <p
            className={cn(
              "max-w-[85%] self-end rounded-card rounded-br-sm bg-fg px-3.5 py-2 font-medium text-bg",
              enter,
            )}
          >
            {said}
          </p>
        ) : null}
        {beat.sent && !beat.replied ? (
          <p className="flex gap-1 self-start rounded-card bg-surface px-3.5 py-3">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1.5 animate-pulse rounded-full bg-fg-muted motion-reduce:animate-none"
              />
            ))}
          </p>
        ) : null}
        {beat.replied ? (
          <div
            className={cn(
              "flex flex-col gap-3 self-start rounded-card rounded-bl-sm bg-surface px-3.5 py-3",
              enter,
            )}
          >
            <p>Got it. Confirm it and it goes in the log.</p>
            <div className="flex flex-col gap-2.5 rounded-control border border-border bg-bg p-3">
              <p className="font-semibold">
                Log a run on Kraton 6S: 3 packs, using 6S #1
              </p>
              {beat.saved ? (
                <p
                  className={cn(
                    "flex items-center gap-1.5 text-fg-muted",
                    enter,
                  )}
                >
                  <IconCircleCheck className="size-5 text-success" />
                  Saved to history
                </p>
              ) : (
                <span className="self-start rounded-control bg-secondary px-3 py-1.5 font-semibold text-on-secondary">
                  Save to history
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <div className="m-3 flex items-center gap-2 rounded-full border border-control bg-surface py-1.5 pr-1.5 pl-4">
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            typing ? "text-fg" : "text-fg-muted",
          )}
        >
          {typing ? said.slice(0, beat.typed) : "Message about Kraton 6S"}
          {typing ? (
            <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-fg motion-reduce:animate-none" />
          ) : null}
        </span>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-on-brand transition-colors",
            typing ? "bg-brand" : "bg-brand/60",
          )}
        >
          <IconSend2 className="size-4" />
        </span>
      </div>
    </div>
  );
}

/** One line of a history list. */
function HistoryLine({
  icon: LineIcon,
  summary,
  detail,
  date,
  fromChat,
  compact,
}: Line & { fromChat?: boolean; compact?: boolean }) {
  return (
    <div className="flex gap-3">
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-surface-raised",
          compact ? "size-8" : "size-9",
        )}
      >
        <LineIcon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold">{summary}</p>
        <p className="truncate text-fg-muted">{detail}</p>
        {fromChat ? (
          <Badge tone="info" className="mt-0.5 self-start">
            Logged from chat
          </Badge>
        ) : null}
      </div>
      <p className="shrink-0 text-fg-muted">{date}</p>
    </div>
  );
}

const newRun: Line = {
  icon: IconBattery3,
  summary: "Ran 3 packs",
  detail: "Kraton 6S · using 6S #1",
  date: "Today",
};

/** The rig's history with the new run on top. */
function TimelineCard({ fresh, still }: { fresh: boolean; still: boolean }) {
  return (
    <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5 text-sm shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <p className="font-display text-2xl leading-none font-bold tracking-wide uppercase italic">
          Kraton 6S
        </p>
        <p className="text-fg-muted">History</p>
      </div>
      <p className="font-semibold text-fg-muted">December</p>
      {/* The newest line is picked out, as the app does just after saving. */}
      <div
        className={cn(
          "-m-2 rounded-control bg-surface-raised p-2",
          fresh &&
            !still &&
            "animate-log-in [animation-delay:250ms] motion-reduce:animate-none",
        )}
      >
        <HistoryLine {...newRun} fromChat compact />
      </div>
      <HistoryLine {...diffOil} compact />
      <HistoryLine {...newEsc} compact />
    </div>
  );
}

const nav: { icon: Icon; label: string }[] = [
  { icon: IconHome, label: "Garage" },
  { icon: IconBattery3, label: "Gear" },
  { icon: IconHistory, label: "History" },
  { icon: IconMessage, label: "Chat" },
];

/** The History page as it looks on a laptop. */
function DesktopScreen() {
  return (
    <div className="@container flex h-full bg-bg text-fg">
      <div className="hidden w-36 shrink-0 flex-col gap-1 border-r border-border bg-surface p-3 text-xs @md:flex">
        <p className="mb-2 flex items-center gap-1.5">
          <LogoMark className="h-5 w-6" />
          <span className="font-display text-sm font-bold tracking-wide uppercase italic">
            <span className="text-brand-text">RC</span> Fleets
          </span>
        </p>
        {nav.map((item) => (
          <p
            key={item.label}
            className={cn(
              "flex items-center gap-2 rounded-control px-2 py-1.5 font-medium",
              item.label === "History" && "bg-surface-raised",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </p>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-hidden p-4 text-xs @lg:p-6 @lg:text-sm">
        <p className="font-display text-2xl leading-none font-bold tracking-wide uppercase italic @lg:text-3xl">
          History
        </p>
        <div className="flex gap-1.5">
          {["All rigs", "This month"].map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-control px-2.5 py-0.5"
            >
              {chip}
            </span>
          ))}
        </div>
        <div className="grid min-h-0 gap-3 @2xl:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3 @lg:p-4">
            <p className="font-semibold text-fg-muted">December</p>
            <HistoryLine {...newRun} fromChat compact />
            <HistoryLine {...diffOil} compact />
            <p className="font-semibold text-fg-muted">November</p>
            <HistoryLine {...newEsc} compact />
            <HistoryLine {...diffs} compact />
          </div>
          <div className="hidden flex-col gap-2 rounded-card border border-border bg-surface p-4 @2xl:flex">
            <p className="font-semibold text-fg-muted">Kraton 6S</p>
            <p className="font-display text-4xl leading-none font-bold">42</p>
            <p className="text-fg-muted">packs run</p>
            <p className="mt-2 font-semibold text-fg-muted">Due soon</p>
            <p>Diff oil in 12 packs</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Devices */

const bezel =
  "bg-linear-to-b from-[#4a4d53] via-[#232529] to-[#101113] shadow-[0_40px_70px_-25px_rgb(0_0_0/0.65),0_18px_30px_-18px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.25),inset_0_0_0_1px_rgb(255_255_255/0.06)]";

function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "relative mx-auto h-[36rem] w-[17.5rem] rounded-[2.6rem] p-[0.55rem]",
        bezel,
      )}
    >
      <div className="relative h-full overflow-hidden rounded-[2.1rem] ring-1 ring-black">
        {children}
        <span className="absolute top-2 left-1/2 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
      </div>
    </div>
  );
}

function LaptopShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className={cn("rounded-[1.1rem] p-[0.6rem]", bezel)}>
        <div className="aspect-[16/10] overflow-hidden rounded-[0.5rem] ring-1 ring-black">
          {children}
        </div>
      </div>
      <div className="mx-[-4%] h-3 rounded-b-xl bg-linear-to-b from-[#3a3d42] to-[#16181b]" />
    </div>
  );
}

/* ------------------------------------------------------------------ Stage */

/**
 * The pinned stage: one device that starts as a phone and opens out into a
 * laptop, with the history card sliding in beside the phone in between.
 */
function Stage({ beat }: { beat: Beat }) {
  const phone = !beat.laptop;
  return (
    <div className="@container relative h-(--stage-h) w-full [--phone-w:calc(var(--stage-h)*0.486)] [--stage-h:min(36rem,calc(100dvh-8rem))]">
      {/* The device: a phone, then a laptop. */}
      <div
        className={cn(
          "absolute top-1/2 -translate-y-1/2 transition-[left,width,height,border-radius,padding] duration-700 ease-out-quint motion-reduce:transition-none",
          bezel,
          phone
            ? "h-(--stage-h) w-(--phone-w) rounded-[2.6rem] p-[0.55rem]"
            : "left-0 h-[min(var(--stage-h),58cqw)] w-full rounded-[1.1rem] p-[0.6rem]",
          phone &&
            (beat.logged
              ? "left-[calc(50%-(var(--phone-w)+18.5rem)/2)]"
              : "left-[calc(50%-var(--phone-w)/2)]"),
        )}
      >
        <div
          className={cn(
            "relative h-full overflow-hidden ring-1 ring-black transition-[border-radius] duration-700",
            phone ? "rounded-[2.1rem]" : "rounded-[0.5rem]",
          )}
        >
          <div
            className={cn(
              "absolute inset-y-0 left-0 w-[calc(var(--phone-w)-1.1rem)] transition-opacity duration-300",
              phone ? "opacity-100" : "opacity-0",
            )}
          >
            <ChatScreen beat={beat} still={false} />
          </div>
          <div
            className={cn(
              "absolute inset-0 transition-opacity duration-500",
              phone ? "opacity-0" : "opacity-100 delay-300",
            )}
          >
            <DesktopScreen />
          </div>
          <span
            className={cn(
              "absolute top-2 left-[calc(var(--phone-w)/2-0.55rem)] h-5 w-20 -translate-x-1/2 rounded-full bg-black transition-opacity duration-200",
              phone ? "opacity-100" : "opacity-0",
            )}
          />
        </div>
        {/* The laptop's base, once it is a laptop. */}
        <div
          className={cn(
            "absolute inset-x-[-4%] top-full h-3 rounded-b-xl bg-linear-to-b from-[#3a3d42] to-[#16181b] transition-opacity duration-500",
            phone ? "opacity-0" : "opacity-100 delay-300",
          )}
        />
      </div>

      {/* The history card, beside the phone. */}
      <div
        className={cn(
          "absolute top-1/2 left-[calc(50%+(var(--phone-w)+18.5rem)/2-17rem)] w-[17rem] -translate-y-1/2 transition-[opacity,translate] duration-500 ease-out-quint motion-reduce:transition-none",
          beat.logged && phone
            ? "translate-x-0 opacity-100"
            : "pointer-events-none -translate-x-8 opacity-0",
        )}
      >
        <TimelineCard fresh={beat.logged} still={false} />
      </div>
    </div>
  );
}

function Caption({
  step,
  active,
}: {
  step: (typeof steps)[number];
  /** Whether the scene is showing this caption now. */
  active: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-l-4 pl-5 transition-colors duration-300 motion-reduce:transition-none",
        active ? "border-brand" : "border-line",
      )}
    >
      <h3
        className={cn(
          "font-display text-3xl leading-tight font-semibold tracking-wide uppercase transition-colors duration-300",
          active ? "text-fg" : "text-fg-muted",
        )}
      >
        {step.title}
      </h3>
      <p className="max-w-md text-lg text-fg-muted">{step.body}</p>
    </div>
  );
}

/** Follows the page's scroll through the story and returns the beat. */
function useStoryBeat() {
  const track = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState<Beat>(() => beatAt(0));

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const element = track.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const span = box.height - window.innerHeight;
      const next = beatAt(span > 0 ? clamp(-box.top / span) : 0);
      setBeat((current) => (sameBeat(current, next) ? current : next));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return { track, beat };
}

/** The three beats as still pictures under their captions. */
function StillStory() {
  return (
    <ol className="flex flex-col gap-14">
      {steps.map((step, index) => (
        <li
          key={step.title}
          className="grid items-center gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16"
        >
          <Caption step={step} active />
          <div aria-hidden className="min-w-0">
            {index === 0 ? (
              <PhoneShell>
                <ChatScreen beat={stills[0]} still />
              </PhoneShell>
            ) : index === 1 ? (
              <div className="mx-auto max-w-sm">
                <TimelineCard fresh still />
              </div>
            ) : (
              <LaptopShell>
                <DesktopScreen />
              </LaptopShell>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function RunStory() {
  const { track, beat } = useStoryBeat();
  return (
    <>
      {/* Phones, and anyone who has asked for less motion. */}
      <div className="motion-safe:lg:hidden">
        <StillStory />
      </div>

      {/* Wide screens: the stage stays put while the story scrolls. */}
      <div
        ref={track}
        className="relative hidden h-[340vh] motion-safe:lg:block"
      >
        <div className="sticky top-14 flex h-[calc(100dvh-3.5rem)] items-center">
          <div className="grid w-full grid-cols-[minmax(0,20rem)_minmax(0,1fr)] items-center gap-12">
            <ol className="flex flex-col gap-10">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <Caption step={step} active={index === beat.step} />
                </li>
              ))}
            </ol>
            <div aria-hidden>
              <Stage beat={beat} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
