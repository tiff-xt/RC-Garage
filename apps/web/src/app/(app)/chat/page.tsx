import { buttonStyles, Card, DisplayHeading } from "@rc-garage/ui";
import { IconLock } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Chat" };

const conversation = [
  { from: "you", text: "I installed a Max4 ESC on the XR5." },
  {
    from: "assistant",
    text: "Logged. The XR5 now shows the Max4 ESC, and today's date is on the history entry.",
  },
  {
    from: "you",
    text: "What gearing was I running before I changed the motor?",
  },
  {
    from: "assistant",
    text: "A 20T pinion. You moved to 22T on Dec 2, the same day as the ESC.",
  },
] as const;

/**
 * Chat is the one feature that needs an account, because it has to read and
 * update a garage on the server. Until then this page shows what it does
 * with an example conversation.
 */
export default function ChatPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <DisplayHeading>Chat</DisplayHeading>
        <p className="max-w-prose text-lg text-fg-muted">
          Tell the assistant what you changed and it updates the rig and writes
          the history entry. Ask it something later and it answers from your own
          log.
        </p>
      </div>

      <Card className="flex flex-col gap-0 p-0">
        <p className="border-b border-border px-6 py-3 text-sm text-fg-muted">
          Example conversation
        </p>
        <ul className="flex flex-col gap-3 p-6">
          {conversation.map((message) => (
            <li
              key={message.text}
              className={
                message.from === "you"
                  ? "max-w-[85%] self-end rounded-card rounded-br-sm bg-fg px-4 py-3 text-bg"
                  : "max-w-[85%] self-start rounded-card rounded-bl-sm bg-surface-raised px-4 py-3"
              }
            >
              <span className="sr-only">
                {message.from === "you" ? "You: " : "Assistant: "}
              </span>
              {message.text}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-surface-raised/50 px-6 py-5">
          <p className="flex items-center gap-2.5 font-semibold">
            <IconLock aria-hidden className="size-5 text-fg-muted" />
            Chat needs an account
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/signup" className={buttonStyles()}>
              Create an account
            </Link>
            <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
              Log in
            </Link>
          </div>
        </div>
      </Card>

      <p className="max-w-prose text-fg-muted">
        The assistant works on a garage saved to your account, not one saved in
        a browser. Everything else works in guest mode.
      </p>
    </div>
  );
}
