"use client";

import { Button, Dialog, TextField, toast } from "@rc-fleets/ui";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { formatDay, toDateInputValue } from "@/lib/dates";
import { garageService } from "@/lib/use-garage";

/** A reminder or a to-do that can be put off or removed. */
export interface SnoozeTarget {
  kind: "reminder" | "todo";
  vehicleId: string;
  id: string;
  /** The job or the to-do's text. */
  label: string;
  rigName: string;
}

const choices = [
  { label: "1 week", days: 7 },
  { label: "1 month", days: 30 },
  { label: "3 months", days: 90 },
] as const;

function dayFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateInputValue(date.toISOString());
}

/**
 * Puts a reminder or a to-do off until a later day, or removes it for
 * good. Putting it off takes it out of "Needs attention" and the due count
 * until that day; it stays on the rig's page, marked, and can be brought
 * back at any time.
 */
export function SnoozeDialog({
  target,
  onClose,
}: {
  target: SnoozeTarget | null;
  onClose: () => void;
}) {
  const [date, setDate] = useState("");
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const tomorrow = dayFromNow(1);

  function close() {
    setDate("");
    setConfirmingRemove(false);
    onClose();
  }

  async function snoozeUntil(until: string, how: string) {
    if (!target) return;
    await garageService().snooze({
      vehicleId: target.vehicleId,
      ...(target.kind === "reminder"
        ? { reminderId: target.id }
        : { todoId: target.id }),
      until,
    });
    track("Item Snoozed", { kind: target.kind, how });
    toast(`Snoozed until ${formatDay(until)}: ${target.label}.`);
    close();
  }

  async function remove() {
    if (!target) return;
    const ref = { vehicleId: target.vehicleId };
    if (target.kind === "reminder") {
      await garageService().deleteReminder({ ...ref, reminderId: target.id });
    } else {
      await garageService().deleteTodo({ ...ref, todoId: target.id });
    }
    toast(`Removed from ${target.rigName}: ${target.label}.`);
    close();
  }

  return (
    <Dialog
      open={target !== null}
      onClose={close}
      title={target ? `Snooze: ${target.label}` : "Snooze"}
    >
      {target ? (
        <>
          <p className="text-fg-muted">
            On {target.rigName}. It leaves the Needs attention list until the
            day you pick, then comes back. Logging runs in the meantime does not
            bring it back early.
          </p>
          <div className="flex flex-wrap gap-2">
            {choices.map((choice) => (
              <Button
                key={choice.days}
                variant="secondary"
                onClick={() =>
                  void snoozeUntil(dayFromNow(choice.days), choice.label)
                }
              >
                {choice.label}
              </Button>
            ))}
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (date >= tomorrow) void snoozeUntil(date, "date");
            }}
          >
            <TextField
              label="Or until a date"
              name="until"
              type="date"
              min={tomorrow}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
            <Button
              type="submit"
              variant="confirm"
              aria-disabled={date < tomorrow}
            >
              Snooze until then
            </Button>
          </form>
          <div className="flex flex-col items-start gap-2 border-t border-border pt-4">
            {confirmingRemove ? (
              <>
                <p>
                  Remove this{" "}
                  {target.kind === "reminder" ? "reminder" : "to-do"} for good?
                  {target.kind === "reminder"
                    ? " The work already logged for it stays in the history."
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" onClick={() => void remove()}>
                    Remove it
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setConfirmingRemove(false);
                    }}
                  >
                    Keep it
                  </Button>
                </div>
              </>
            ) : (
              <Button
                variant="ghost"
                className="-ml-3 text-danger-text hover:bg-danger-text/10"
                onClick={() => {
                  setConfirmingRemove(true);
                }}
              >
                Remove for good instead
              </Button>
            )}
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
