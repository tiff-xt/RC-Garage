"use client";

import { Badge, Button, cn } from "@rc-fleets/ui";
import { IconCircleCheck, IconReplace } from "@tabler/icons-react";
import { useState } from "react";
import { track } from "@/lib/analytics";

/*
 * The landing page's chat demo: a scripted conversation that shows what
 * the assistant is for. It is a recording, not the assistant itself, and
 * says so. The wording of each reply and card matches the real app.
 */

interface Turn {
  id: string;
  /** What the visitor taps to "say". */
  prompt: string;
  reply: string;
  /** A change for the visitor to confirm, as the real assistant prepares. */
  card?: { line: string; logged: string };
}

const turns: Turn[] = [
  {
    id: "log",
    prompt: "Put a Hobbywing Max6 in the Kraton, $160",
    reply: "I have prepared that for you. Confirm it and it goes in the log.",
    card: {
      line: "Install Hobbywing Max6 (esc) on Kraton, $160.00",
      logged: "Installed Hobbywing Max6 (esc)",
    },
  },
  {
    id: "due",
    prompt: "What is due on the Kraton?",
    reply:
      "Change diff oil is due: 15 of 15 packs since you last did it on Nov 20. Check bearings is at 6 of 10 packs, so not yet.",
  },
  {
    id: "packs",
    prompt: "Which battery has the most cycles?",
    reply:
      "6S #2, with 41 cycles. 6S #1 is at 28. You noted 6S #2 as slightly puffed, so check it against the maker's limits before the next charge.",
  },
];

export function ChatDemo() {
  const [asked, setAsked] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const shown = turns.filter((turn) => asked.includes(turn.id));
  const remaining = turns.filter((turn) => !asked.includes(turn.id));

  return (
    <div className="glass flex flex-col gap-5 rounded-card border border-border p-5 shadow-card sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-2xl leading-tight font-semibold tracking-wide uppercase">
          Ask your garage
        </p>
        <Badge>Example conversation</Badge>
      </div>

      <div
        role="log"
        aria-label="Example conversation with the assistant"
        className="flex min-h-40 flex-col gap-3"
      >
        {shown.length === 0 ? (
          <p className="m-auto max-w-xs text-center text-fg-muted">
            Tap something to say below and see what comes back.
          </p>
        ) : null}
        {shown.map((turn) => (
          <div key={turn.id} className="flex animate-log-in flex-col gap-3">
            <p className="max-w-[85%] self-end rounded-card rounded-br-sm bg-secondary px-4 py-2.5 text-on-secondary">
              <span className="sr-only">You: </span>
              {turn.prompt}
            </p>
            <div className="max-w-[90%] self-start rounded-card rounded-bl-sm bg-surface px-4 py-3">
              <p>
                <span className="sr-only">Assistant: </span>
                {turn.reply}
              </p>
              {turn.card ? (
                <div className="mt-3 flex flex-col gap-3 rounded-control border border-border p-3">
                  <p className="font-semibold">{turn.card.line}</p>
                  {saved ? (
                    <p className="flex items-center gap-1.5 text-sm text-fg-muted">
                      <IconCircleCheck aria-hidden className="size-5" />
                      Saved to history
                    </p>
                  ) : (
                    <Button
                      variant="confirm"
                      className="self-start"
                      onClick={() => {
                        setSaved(true);
                        track("Chat Demo Used", { step: "save" });
                      }}
                    >
                      Save to history
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
            {turn.card && saved ? (
              <div className="flex animate-log-in items-center gap-3 self-stretch rounded-control bg-surface p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
                  <IconReplace aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{turn.card.logged}</p>
                  <p className="text-sm text-fg-muted">
                    Replaced Spektrum Firma 150A, just now, in Kraton&rsquo;s
                    history
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {remaining.length > 0 ? (
        <ul
          aria-label="Things to say"
          className={cn("flex flex-wrap gap-2 border-t border-border pt-4")}
        >
          {remaining.map((turn) => (
            <li key={turn.id}>
              <button
                type="button"
                className="min-h-11 rounded-full bg-surface-raised px-4 py-2 text-left text-[0.9375rem] font-semibold transition-[background-color,transform] duration-150 hover:bg-border-strong/25 active:scale-95"
                onClick={() => {
                  setAsked((current) => [...current, turn.id]);
                  track("Chat Demo Used", { step: turn.id });
                }}
              >
                {turn.prompt}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border pt-4 text-[0.9375rem] text-fg-muted">
          That is the idea: say it once, find it any time.
        </p>
      )}
    </div>
  );
}
