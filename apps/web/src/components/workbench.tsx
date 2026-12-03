"use client";

import { Badge, buttonStyles, cn } from "@rc-fleets/ui";
import { IconPlus, IconReplace } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { IconBasher } from "./vehicle-icons";

/**
 * The landing page's live demo: a rig on the bench that visitors can change.
 * Every swap writes a history entry in the same wording the real app uses,
 * so people feel the core loop before they sign up or type anything.
 */

// Real, widely used parts for a 6S truck, so the demo reads like a garage
// people recognise. Each slot starts on the part such a truck ships with.
const slots = [
  {
    id: "esc",
    label: "ESC",
    options: [
      "Spektrum Firma 150A",
      "Hobbywing Max6",
      "Castle Mamba Monster X",
    ],
  },
  {
    id: "motor",
    label: "Motor",
    options: [
      "Spektrum Firma 2050KV",
      "Hobbywing 4985 1650KV",
      "Castle 1717 1650KV",
    ],
  },
  {
    id: "tires",
    label: "Tires",
    options: [
      "dBoots Copperhead2",
      "Pro-Line Badlands MX43",
      "Pro-Line Trencher X",
    ],
  },
] as const;

type SlotId = (typeof slots)[number]["id"];

interface BenchEntry {
  id: number;
  summary: string;
  replaced: string | null;
}

const initialParts: Record<SlotId, string> = {
  esc: "Spektrum Firma 150A",
  motor: "Spektrum Firma 2050KV",
  tires: "dBoots Copperhead2",
};

const firstEntry: BenchEntry = {
  id: 0,
  summary: "Added Bench rig to the garage",
  replaced: null,
};

export function Workbench() {
  const [parts, setParts] = useState(initialParts);
  const [entries, setEntries] = useState<BenchEntry[]>([firstEntry]);
  const changes = entries.length - 1;

  function fit(slot: SlotId, name: string) {
    const previous = parts[slot];
    if (previous === name) return;
    setParts({ ...parts, [slot]: name });
    setEntries([
      {
        id: entries.length,
        summary: `Installed ${name} (${slot})`,
        replaced: previous,
      },
      ...entries,
    ]);
  }

  return (
    <div className="glass grid gap-8 rounded-card border border-border p-5 shadow-card sm:p-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-3xl leading-none font-bold tracking-wide uppercase italic">
            Bench rig
          </p>
          <Badge className="gap-1.5">
            <IconBasher aria-hidden className="size-4" />
            Truck
          </Badge>
        </div>
        <p className="text-[0.9375rem] text-fg-muted">
          Swap a part and watch the log write itself.
        </p>
        {slots.map((slot) => (
          <fieldset key={slot.id} className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">{slot.label}</legend>
            <div className="flex flex-wrap gap-2">
              {slot.options.map((option) => (
                <label key={option} className="cursor-pointer">
                  <input
                    type="radio"
                    name={`bench-${slot.id}`}
                    className="peer sr-only"
                    checked={parts[slot.id] === option}
                    onChange={() => {
                      fit(slot.id, option);
                    }}
                  />
                  <span className="inline-flex min-h-11 items-center rounded-full bg-surface-raised px-4 text-[0.9375rem] font-semibold transition-[background-color,color,transform] duration-150 peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary active:scale-95">
                    {option}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:border-l lg:border-border lg:pl-8">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-2xl leading-tight font-semibold tracking-wide uppercase">
            History
          </p>
          <p className="text-sm text-fg-muted">
            {changes === 0
              ? "No changes yet"
              : changes === 1
                ? "1 change logged"
                : `${changes} changes logged`}
          </p>
        </div>
        {/* Only the latest few are shown, so the panel never needs to scroll. */}
        <div role="log" aria-label="Bench rig history">
          <ol className="flex flex-col gap-3">
            {entries.slice(0, 4).map((entry) => (
              <li
                key={entry.id}
                className={cn(
                  "flex gap-3 rounded-control bg-surface p-3",
                  entry.id > 0 && "animate-log-in",
                )}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
                  {entry.replaced ? (
                    <IconReplace aria-hidden className="size-5" />
                  ) : (
                    <IconPlus aria-hidden className="size-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{entry.summary}</p>
                  <p className="text-sm text-fg-muted">
                    {entry.replaced
                      ? `Replaced ${entry.replaced}, just now`
                      : "Today"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        {changes >= 2 ? (
          <div className="flex animate-log-in flex-col items-start gap-3 border-t border-border pt-4">
            <p className="text-[0.9375rem]">
              That is the whole idea. Now do it for the rigs you actually own.
            </p>
            <Link
              href="/garage"
              className={buttonStyles({ variant: "secondary" })}
            >
              Open my garage
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
