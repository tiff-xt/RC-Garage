"use client";

import { Button, cn, TextField } from "@rc-garage/ui";
import { IconInfoCircle, IconSend } from "@tabler/icons-react";
import { useState, type SyntheticEvent } from "react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ChatPanelProps {
  /** False until an AI provider key is configured. */
  assistantEnabled: boolean;
}

/**
 * Chat thread UI. The assistant is not wired up yet, so messages stay in
 * this browser tab only. The layout and accessibility are final; the data
 * source is the part that changes.
 */
export function ChatPanel({ assistantEnabled }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content },
    ]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-5">
      {assistantEnabled ? null : (
        <p className="flex items-start gap-2 rounded-card border border-secondary p-4 text-[0.9375rem]">
          <IconInfoCircle
            aria-hidden
            className="mt-0.5 size-5 shrink-0 text-secondary"
          />
          The assistant is not connected yet. You can try the composer, but
          messages get no reply and are not saved.
        </p>
      )}

      <div
        role="log"
        aria-label="Conversation"
        aria-live="polite"
        className="flex min-h-64 flex-col gap-3 rounded-card border border-border bg-surface p-4"
      >
        {messages.length === 0 ? (
          <p className="m-auto max-w-sm text-center text-fg-muted">
            Ask a hobby question, or tell it what you changed. For example:
            &ldquo;I installed a Max4 ESC on the XR5.&rdquo;
          </p>
        ) : (
          messages.map((message) => (
            <p
              key={message.id}
              className={cn(
                "max-w-[85%] rounded-card px-4 py-3 break-words whitespace-pre-wrap",
                message.role === "user"
                  ? "self-end bg-surface-raised"
                  : "self-start border border-border",
              )}
            >
              <span className="sr-only">
                {message.role === "user" ? "You: " : "Assistant: "}
              </span>
              {message.content}
            </p>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex items-end gap-3">
        <TextField
          label="Message"
          hideLabel
          name="message"
          placeholder="Message the garage assistant"
          autoComplete="off"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          className="flex-1"
        />
        <Button type="submit">
          <IconSend aria-hidden className="size-5" />
          Send
        </Button>
      </form>
    </div>
  );
}
