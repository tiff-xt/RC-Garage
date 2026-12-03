"use client";

import type { Attention } from "@rc-fleets/core";
import { Badge, Button, SectionHeading, toast } from "@rc-fleets/ui";
import { IconCheck } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { garageService } from "@/lib/use-garage";

/** Rows shown before the rest are folded behind a button. */
const FOLD = 6;

const rowClass =
  "flex items-center gap-3 border-b border-border py-1.5 text-sm";
const rigClass =
  "shrink-0 font-medium text-secondary underline-offset-2 hover:underline";

/**
 * Everything that needs doing across the garage, in one list: maintenance
 * that has come due first, then open to-dos. Each can be finished from
 * here. Draws nothing when there is nothing to do.
 */
export function NeedsAttention({ attention }: { attention: Attention }) {
  const [showAll, setShowAll] = useState(false);
  const total = attention.due.length + attention.todos.length;
  if (total === 0) return null;

  const dueShown = showAll ? attention.due : attention.due.slice(0, FOLD);
  const todosShown = showAll
    ? attention.todos
    : attention.todos.slice(0, Math.max(0, FOLD - dueShown.length));
  const hidden = total - dueShown.length - todosShown.length;

  return (
    <section
      aria-labelledby="needs-attention"
      className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <SectionHeading id="needs-attention">Needs attention</SectionHeading>
        <p className="text-sm text-fg-muted">
          {[
            attention.due.length > 0 ? `${attention.due.length} due` : "",
            attention.todos.length > 0
              ? attention.todos.length === 1
                ? "1 to-do"
                : `${attention.todos.length} to-dos`
              : "",
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      </div>
      <ul className="flex flex-col border-t border-border">
        {dueShown.map(({ vehicle, reminder, status }) => (
          <li key={reminder.id} className={rowClass}>
            <Badge className="shrink-0 bg-brand text-on-brand">Due</Badge>
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
              <span className="font-semibold break-words">
                {reminder.title}
              </span>
              <span className="text-xs text-fg-muted">{status.progress}</span>
            </div>
            <Link href={`/garage/${vehicle.id}`} className={rigClass}>
              {vehicle.name}
            </Link>
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Mark done: ${reminder.title} on ${vehicle.name}`}
              onClick={() => {
                track("Reminder Done", { wasDue: true });
                void garageService()
                  .completeReminder({
                    vehicleId: vehicle.id,
                    reminderId: reminder.id,
                  })
                  .then(() => {
                    toast(
                      `Logged on ${vehicle.name}: ${reminder.title}. The count starts again.`,
                    );
                  });
              }}
            >
              <IconCheck aria-hidden className="size-4" />
              Done
            </Button>
          </li>
        ))}
        {todosShown.map(({ vehicle, todo }) => (
          <li key={todo.id} className={rowClass}>
            <label className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-(--color-secondary)"
                checked={false}
                onChange={() => {
                  track("Todo Ticked", { done: true });
                  void garageService()
                    .toggleTodo({ vehicleId: vehicle.id, todoId: todo.id })
                    .then(() => {
                      toast(`Ticked off on ${vehicle.name}: ${todo.text}.`);
                    });
                }}
              />
              <span className="break-words">{todo.text}</span>
            </label>
            <Link href={`/garage/${vehicle.id}`} className={rigClass}>
              {vehicle.name}
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 || showAll ? (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          aria-expanded={showAll}
          onClick={() => {
            setShowAll((current) => !current);
          }}
        >
          {showAll ? "Show fewer" : `Show ${hidden} more`}
        </Button>
      ) : null}
    </section>
  );
}
