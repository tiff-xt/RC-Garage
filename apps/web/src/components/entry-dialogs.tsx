"use client";

import { Button, Dialog, TextAreaField, TextField } from "@rc-fleets/ui";
import { useState, type SyntheticEvent } from "react";
import {
  fromDateInputValue,
  toDateInputValue,
  todayInputValue,
} from "@/lib/dates";
import { fieldErrorsFrom, textValue, type FieldErrors } from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import type { ListedEntry } from "./history-list";

const messages = {
  summary: "Enter what happened, in 1 to 200 characters.",
  detail: "Keep the details under 4,000 characters.",
  occurredAt: "Enter a valid date.",
};

export interface EntryDialogProps {
  /** The entry being acted on, or null when the dialog is closed. */
  entry: ListedEntry | null;
  onClose: () => void;
  /** Called after the change is saved, with a message to announce. */
  onDone: (message: string) => void;
}

/** Corrects a note or maintenance entry. */
export function EditEntryDialog({ entry, onClose, onDone }: EntryDialogProps) {
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry) return;
    const formData = new FormData(event.currentTarget);
    const occurredAt = fromDateInputValue(textValue(formData, "occurredAt"));
    if (!occurredAt) {
      setErrors({ occurredAt: messages.occurredAt });
      return;
    }
    try {
      await garageService().updateEntry({
        eventId: entry.id,
        summary: textValue(formData, "summary"),
        detail: textValue(formData, "detail"),
        occurredAt,
      });
      setErrors({});
      onDone("Entry updated.");
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error, messages);
      if (!fieldErrors) throw error;
      setErrors(fieldErrors);
    }
  }

  return (
    <Dialog
      open={entry !== null}
      onClose={() => {
        setErrors({});
        onClose();
      }}
      title="Edit entry"
    >
      {entry ? (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <TextField
            label="What happened"
            name="summary"
            autoComplete="off"
            required
            maxLength={200}
            defaultValue={entry.summary}
            error={errors.summary}
          />
          <TextAreaField
            label="Details (optional)"
            name="detail"
            maxLength={4000}
            defaultValue={entry.detail ?? ""}
            error={errors.detail}
          />
          <TextField
            label="Date"
            name="occurredAt"
            type="date"
            required
            max={todayInputValue()}
            defaultValue={toDateInputValue(entry.occurredAt)}
            error={errors.occurredAt}
          />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="confirm">
              Save entry
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}

/** Confirms before deleting a note or maintenance entry. */
export function DeleteEntryDialog({
  entry,
  onClose,
  onDone,
}: EntryDialogProps) {
  async function handleDelete() {
    if (!entry) return;
    await garageService().deleteEntry(entry.id);
    onDone("Entry deleted.");
  }

  return (
    <Dialog open={entry !== null} onClose={onClose} title="Delete this entry?">
      {entry ? (
        <>
          <p>
            &ldquo;{entry.summary}&rdquo; will be removed from the history. This
            cannot be undone.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="danger" onClick={() => void handleDelete()}>
              Delete entry
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Keep entry
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
