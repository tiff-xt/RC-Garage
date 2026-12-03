"use client";

import { Button, Dialog } from "@rc-fleets/ui";
import { IconMessages, IconPlus, IconSend2 } from "@tabler/icons-react";
import { useId, useState, type SyntheticEvent } from "react";
import { track } from "@/lib/analytics";
import { ChatPanel } from "./chat-panel";

export interface ChatDockProps {
  vehicleId: string;
  vehicleName: string;
  /** Opens the form for logging a part or an entry by hand. */
  onLogByHand: () => void;
}

/**
 * The assistant, docked at the bottom of a rig's page. Typing here is the
 * quickest way to log a change or ask about the rig: sending opens the
 * conversation with the message already on its way.
 *
 * The plus button keeps the by-hand form one tap away, and the chat button
 * reopens the conversation without sending anything.
 */
export function ChatDock({
  vehicleId,
  vehicleName,
  onLogByHand,
}: ChatDockProps) {
  const [draft, setDraft] = useState("");
  /** Null while closed. Otherwise the message the chat opens with, if any. */
  const [opened, setOpened] = useState<{ message?: string } | null>(null);
  const inputId = useId();

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;
    track("Chat Opened", { from: "dock message" });
    setDraft("");
    setOpened({ message });
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-3 sm:bottom-6 sm:px-6">
        <form
          onSubmit={handleSubmit}
          aria-label={`Ask about ${vehicleName}`}
          className="glass pointer-events-auto mx-auto flex max-w-2xl items-center gap-1 rounded-full border border-border-strong p-1.5 shadow-card"
        >
          <Button
            variant="ghost"
            className="w-11 shrink-0 rounded-full px-0"
            aria-label="Log something by hand"
            onClick={onLogByHand}
          >
            <IconPlus aria-hidden className="size-5" />
          </Button>
          <label htmlFor={inputId} className="sr-only">
            Tell the assistant what you did to {vehicleName}, or ask a question
          </label>
          <input
            id={inputId}
            type="text"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={2000}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            placeholder="Log a change or ask"
            className="min-h-11 w-full min-w-0 rounded-full bg-transparent px-2 text-base text-fg placeholder:text-fg-muted"
          />
          <Button
            variant="ghost"
            className="w-11 shrink-0 rounded-full px-0"
            aria-label="Open the chat"
            onClick={() => {
              track("Chat Opened", { from: "dock button" });
              setOpened({});
            }}
          >
            <IconMessages aria-hidden className="size-5" />
          </Button>
          <Button
            type="submit"
            className="w-11 shrink-0 rounded-full px-0"
            aria-label="Send"
            aria-disabled={!draft.trim()}
          >
            <IconSend2 aria-hidden className="size-5" />
          </Button>
        </form>
      </div>

      <Dialog
        open={opened !== null}
        onClose={() => {
          setOpened(null);
        }}
        title={`Ask about ${vehicleName}`}
        // On a phone the chat rises from the dock as a sheet along the
        // bottom edge. On wider screens it is an ordinary dialog.
        className="mt-auto mb-0 w-full max-w-none animate-pop-in rounded-b-none sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-xl sm:rounded-b-card"
      >
        <ChatPanel
          vehicleId={vehicleId}
          vehicleName={vehicleName}
          compact
          {...(opened?.message ? { initialMessage: opened.message } : {})}
        />
      </Dialog>
    </>
  );
}
