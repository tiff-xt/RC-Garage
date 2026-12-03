"use client";

import { Button, Dialog } from "@rc-fleets/ui";
import { IconMessages, IconPlus, IconSend2 } from "@tabler/icons-react";
import Link from "next/link";
import {
  useId,
  useRef,
  useState,
  type FocusEvent,
  type SyntheticEvent,
} from "react";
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
  const [focused, setFocused] = useState(false);
  const inputId = useId();
  const dockRef = useRef<HTMLDivElement>(null);
  const starters = [
    "I ran 2 packs today",
    `What is due on ${vehicleName}?`,
    "What have I changed this month?",
  ];
  // Starters show while the box is in use and still empty: the moment
  // someone is wondering what they can say.
  const showStarters = focused && draft.trim() === "";

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;
    track("Chat Opened", { from: "dock message" });
    setDraft("");
    setOpened({ message });
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    // Moving between the box and a starter keeps the starters open.
    if (!dockRef.current?.contains(event.relatedTarget)) setFocused(false);
  }

  return (
    <>
      <div
        ref={dockRef}
        className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 px-3 sm:bottom-6 sm:px-6"
      >
        {showStarters ? (
          <ul
            aria-label="Things you can say"
            className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-wrap gap-2"
          >
            {starters.map((starter) => (
              <li key={starter}>
                <button
                  type="button"
                  className="glass min-h-11 rounded-full border border-border-strong px-4 text-[0.9375rem] font-semibold shadow-card transition-colors hover:bg-surface-raised"
                  onBlur={handleBlur}
                  // Phones do not move focus to a tapped button, so without
                  // this the box would blur and the starters would vanish
                  // before the tap landed.
                  onPointerDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => {
                    track("Chat Opened", { from: "dock starter" });
                    setFocused(false);
                    setOpened({ message: starter });
                  }}
                >
                  {starter}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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
            onFocus={() => {
              setFocused(true);
            }}
            onBlur={handleBlur}
            placeholder="Say what you did, or ask"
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
        className="mt-auto mb-0 max-h-[calc(100dvh-1rem)] w-full max-w-none animate-pop-in rounded-b-none px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:rounded-b-card sm:p-6"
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

/**
 * What guests see where the chat dock would be: the same bar, with the
 * by-hand button working and the chat box leading to a free account. A
 * guest's garage never leaves their browser, so the assistant cannot see it.
 */
export function ChatDockTeaser({ onLogByHand }: { onLogByHand: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-3 sm:bottom-6 sm:px-6">
      <div className="glass pointer-events-auto mx-auto flex max-w-2xl items-center gap-1 rounded-full border border-border-strong p-1.5 shadow-card">
        <Button
          variant="ghost"
          className="w-11 shrink-0 rounded-full px-0"
          aria-label="Log something by hand"
          onClick={onLogByHand}
        >
          <IconPlus aria-hidden className="size-5" />
        </Button>
        <Link
          href="/signup"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-2 text-[0.9375rem] text-fg-muted hover:text-fg"
          onClick={() => {
            track("Chat Teaser Clicked");
          }}
        >
          <IconMessages aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0">
            <span className="font-semibold text-secondary underline underline-offset-2">
              Create a free account
            </span>{" "}
            to log by chat
          </span>
        </Link>
      </div>
    </div>
  );
}
