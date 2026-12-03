"use client";

import type { Vehicle } from "@rc-fleets/core";
import { Button, Card, cn, SectionHeading, TextField } from "@rc-fleets/ui";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useState, type SyntheticEvent } from "react";
import { fieldErrorsFrom, textValue, type FormStatusState } from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import { FormStatus } from "./form-status";

const messages = { text: "Enter what needs doing, in 1 to 200 characters." };

/**
 * A rig's to-do list: what still needs ordering, fixing or checking. It is
 * a scratchpad, kept apart from the history, which records what was done.
 */
export function RigTodos({ vehicle }: { vehicle: Vehicle }) {
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const open = vehicle.todos.filter((todo) => !todo.done);
  const done = vehicle.todos.filter((todo) => todo.done);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const todo = await garageService().addTodo({
        vehicleId: vehicle.id,
        text: textValue(new FormData(form), "text"),
      });
      form.reset();
      setError(undefined);
      setStatus({ tone: "success", message: `Added: ${todo.text}.` });
    } catch (caught) {
      const fieldErrors = fieldErrorsFrom(caught, messages);
      if (!fieldErrors) throw caught;
      setError(fieldErrors.text);
      setStatus(null);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <SectionHeading>To do</SectionHeading>
        {vehicle.todos.length > 0 ? (
          <p className="text-sm text-fg-muted">
            {open.length === 0 ? "All done" : `${open.length} to do`}
          </p>
        ) : null}
      </div>
      {vehicle.todos.length === 0 ? (
        <p className="text-fg-muted">
          Nothing on the list. Add what you need to order, fix or check.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...open, ...done].map((todo) => (
            <li
              key={todo.id}
              className="flex items-center justify-between gap-2 rounded-control bg-surface-raised/60 py-1 pr-1.5 pl-4"
            >
              <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-(--color-secondary)"
                  checked={todo.done}
                  onChange={() => {
                    void garageService().toggleTodo({
                      vehicleId: vehicle.id,
                      todoId: todo.id,
                    });
                  }}
                />
                <span
                  className={cn(
                    "break-words",
                    todo.done && "text-fg-muted line-through",
                  )}
                >
                  {todo.text}
                </span>
              </label>
              <Button
                variant="ghost"
                className="w-11 shrink-0 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                aria-label={`Delete to-do: ${todo.text}`}
                onClick={() => {
                  void garageService()
                    .deleteTodo({ vehicleId: vehicle.id, todoId: todo.id })
                    .then(() => {
                      setStatus({
                        tone: "success",
                        message: `Deleted: ${todo.text}.`,
                      });
                    });
                }}
              >
                <IconTrash aria-hidden className="size-5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="flex items-end gap-2"
      >
        <div className="min-w-0 flex-1">
          <TextField
            label="Add a to-do"
            name="text"
            autoComplete="off"
            maxLength={200}
            placeholder="Order rear arms"
            error={error}
          />
        </div>
        <Button
          type="submit"
          variant="confirm"
          className="w-11 shrink-0 px-0"
          aria-label="Add to-do"
        >
          <IconPlus aria-hidden className="size-5" />
        </Button>
      </form>
      {done.length > 0 ? (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            void garageService()
              .clearDoneTodos(vehicle.id)
              .then((count) => {
                setStatus({
                  tone: "success",
                  message:
                    count === 1
                      ? "Cleared 1 finished to-do."
                      : `Cleared ${count} finished to-dos.`,
                });
              });
          }}
        >
          Clear finished
        </Button>
      ) : null}
      <FormStatus status={status} />
    </Card>
  );
}
