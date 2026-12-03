"use client";

import { brand } from "@rc-fleets/core";
import {
  Button,
  Dialog,
  SelectField,
  TextAreaField,
  TextField,
} from "@rc-fleets/ui";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type SyntheticEvent } from "react";
import { pageKind, track } from "@/lib/analytics";
import {
  feedbackAvailable,
  feedbackKinds,
  feedbackSchema,
  sendFeedback,
} from "@/lib/feedback";
import { textValue, type FormStatusState } from "@/lib/forms";
import { useSession } from "@/lib/session";
import { FormStatus } from "./form-status";

/*
 * One feedback dialog for the whole app. Anything can open it by calling
 * openFeedback(): the header, the More menu, or a prompt on a page.
 */

let isOpen = false;
const listeners = new Set<() => void>();

function setOpen(next: boolean) {
  isOpen = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function openFeedback(from: "menu" | "prompt") {
  track("Feedback Opened", { from });
  setOpen(true);
}

/** The dialog itself. Rendered once, in the root layout. */
export function FeedbackDialog() {
  const open = useSyncExternalStore(
    subscribe,
    () => isOpen,
    () => false,
  );
  const session = useSession();
  const pathname = usePathname();
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const [error, setError] = useState<{ message?: string; email?: string }>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  function close() {
    setOpen(false);
    setSent(false);
    setStatus(null);
    setError({});
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    const parsed = feedbackSchema.safeParse({
      kind: textValue(form, "kind"),
      message: textValue(form, "message"),
      email: textValue(form, "email"),
    });
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setError({
        ...(fields.has("message")
          ? { message: "Write a few words, up to 4,000 characters." }
          : {}),
        ...(fields.has("email")
          ? { email: "Enter a full email address, or leave it empty." }
          : {}),
      });
      setStatus({ tone: "error", message: "Not sent. Check the fields." });
      return;
    }
    setSending(true);
    try {
      await sendFeedback(parsed.data, pageKind(pathname));
      track("Feedback Sent", { kind: parsed.data.kind });
      setSent(true);
      setStatus(null);
      setError({});
    } catch {
      setStatus({
        tone: "error",
        message: `Not sent. Try again, or email ${brand.legal.contactEmail}.`,
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onClose={close} title="Send feedback">
      {!feedbackAvailable() ? (
        <p>
          Email{" "}
          <a
            href={`mailto:${brand.legal.contactEmail}`}
            className="text-secondary underline"
          >
            {brand.legal.contactEmail}
          </a>{" "}
          with what you found.
        </p>
      ) : sent ? (
        <>
          <p role="status">
            Sent. Thank you, this is exactly what the beta is for.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setSent(false);
              }}
            >
              Send another
            </Button>
            <Button variant="ghost" onClick={close}>
              Close
            </Button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <p className="text-fg-muted">
            {brand.name} is in beta. Tell us what broke, what is missing, or
            what you would change.
          </p>
          <SelectField
            label="What is it about?"
            name="kind"
            options={feedbackKinds}
            defaultValue="idea"
          />
          <TextAreaField
            label="Your feedback"
            name="message"
            rows={5}
            required
            maxLength={4000}
            hint="For something broken, say what you did and what happened."
            error={error.message}
          />
          {session.status === "user" ? null : (
            <TextField
              label="Email (optional)"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={200}
              hint="Only if you would like a reply."
              error={error.email}
            />
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="confirm" aria-disabled={sending}>
              {sending ? "Sending…" : "Send feedback"}
            </Button>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
          </div>
          <FormStatus status={status} />
        </form>
      )}
    </Dialog>
  );
}
