import { Card, cn } from "@rc-fleets/ui";
import type { Icon } from "@tabler/icons-react";
import type { ReactNode } from "react";

/**
 * A page or tab with nothing in it yet: what will show up here, the few
 * steps that fill it, and the one thing to do first. The steps are a real
 * sequence, so they are numbered.
 */
export function EmptyState({
  icon: StateIcon,
  title,
  body,
  steps,
  actions,
  headingLevel = 2,
}: {
  icon: Icon;
  title: string;
  /** One line on what this place is for. */
  body: string;
  /** How it fills up, in order. Two or three short lines. */
  steps: string[];
  /** The first thing to do: a primary button, perhaps one more. */
  actions: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Card className="flex flex-col gap-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-surface-raised text-brand-text">
          <StateIcon aria-hidden className="size-6" stroke={1.75} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <Heading className="font-display text-2xl leading-tight font-bold tracking-wide uppercase italic">
            {title}
          </Heading>
          <p className="max-w-prose text-fg-muted">{body}</p>
        </div>
      </div>
      <ol
        className={cn(
          "grid gap-3 border-y border-border py-4 sm:gap-6",
          steps.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
        )}
      >
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3 text-sm">
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-strong font-semibold tabular-nums"
            >
              {index + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </Card>
  );
}
