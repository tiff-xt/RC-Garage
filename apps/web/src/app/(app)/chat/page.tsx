import { Card, DisplayHeading } from "@rc-fleets/ui";
import type { Metadata } from "next";
import { ChatGate } from "@/components/chat-gate";
import { ChatScreen } from "@/components/chat-screen";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Chat" };

// Whether the assistant is on depends on the server's settings, so this is
// read on each visit instead of being fixed when the site is built.
export const dynamic = "force-dynamic";

const conversation = [
  { from: "you", text: "I installed a Max4 ESC on the XR5." },
  {
    from: "assistant",
    text: "Ready to save: Install Max4 ESC (esc) on XR5, dated today. Confirm it and it goes in the history.",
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
 * Chat is the one feature that needs an account, because it has to read a
 * garage on the server. Guests see what it does through an example
 * conversation, and so does everyone while the assistant is switched off.
 */
export default function ChatPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <DisplayHeading>Chat</DisplayHeading>
        <p className="max-w-prose text-lg text-fg-muted">
          Tell the assistant what you changed and it gets the history entry
          ready for you to save. Ask it something later and it answers from your
          own log.
        </p>
      </div>

      <ChatScreen
        enabled={features.assistant}
        preview={
          <>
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
              <ChatGate />
            </Card>

            <p className="max-w-prose text-fg-muted">
              The assistant works on a garage saved to your account, not one
              saved in a browser. Everything else works in guest mode.
            </p>
          </>
        }
      />
    </div>
  );
}
