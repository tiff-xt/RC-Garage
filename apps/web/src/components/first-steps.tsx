"use client";

import {
  firstStepsDone,
  type FirstStep,
  type FirstStepId,
} from "@rc-fleets/core";
import { Button, Card, cn, SectionHeading } from "@rc-fleets/ui";
import { IconCheck, IconX } from "@tabler/icons-react";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { setFlag, useFlag } from "@/lib/flags";

const copy: Record<FirstStepId, { todo: string; done: string; why: string }> = {
  part: {
    todo: "Add a part",
    done: "Part added",
    why: "So you know what is fitted, and when it went on.",
  },
  run: {
    todo: "Log a run",
    done: "Run logged",
    why: "Packs are what maintenance is counted in.",
  },
  reminder: {
    todo: "Set a reminder",
    done: "Reminder set",
    why: "It tells you when a job is due, by packs or by days.",
  },
};

/**
 * A short list of first things to do on a rig, shown to someone new until
 * all three are done once or they close it. Each line is ticked from the
 * rig's own record, so doing the thing any way at all ticks it.
 */
export function FirstSteps({
  steps,
  onStep,
}: {
  steps: FirstStep[];
  /** Opens the way to do a step. */
  onStep: (id: FirstStepId) => void;
}) {
  const hidden = useFlag("first-steps");
  const finished = firstStepsDone(steps);

  // Once all three are done there is nothing left to teach.
  useEffect(() => {
    if (hidden || !finished) return;
    setFlag("first-steps");
    track("First Steps Finished");
  }, [hidden, finished]);

  if (hidden || finished) return null;
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <SectionHeading>Get this rig set up</SectionHeading>
          <p className="text-sm text-fg-muted">
            {doneCount} of {steps.length} done. Three quick things make this
            page worth coming back to.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-9 shrink-0 px-0"
          aria-label="Hide these first steps"
          onClick={() => {
            setFlag("first-steps");
            track("First Steps Hidden");
          }}
        >
          <IconX aria-hidden className="size-4" />
        </Button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {steps.map((step) => (
          <li
            key={step.id}
            className={cn(
              "flex flex-col items-start gap-1.5 rounded-control border p-3",
              step.done
                ? "border-border"
                : "border-control bg-surface-raised/60",
            )}
          >
            {step.done ? (
              <p className="flex min-h-9 items-center gap-2 font-semibold">
                <IconCheck
                  aria-hidden
                  className="size-5 shrink-0 text-secondary"
                />
                {copy[step.id].done}
              </p>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onStep(step.id);
                }}
              >
                {copy[step.id].todo}
              </Button>
            )}
            <p className="text-sm text-fg-muted">{copy[step.id].why}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
