import {
  buttonStyles,
  Card,
  DisplayHeading,
  SectionHeading,
} from "@rc-garage/ui";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Chat" };

const examples = [
  "I installed a Max4 ESC on the XR5.",
  "Give me the history for all edits made to the XR5.",
  "What gearing was I running before I changed the motor?",
  "My truck is cogging on takeoff. What should I check?",
];

/**
 * Chat is the one feature that needs an account, because it has to read and
 * update a garage on the server. Until then this page shows what it does.
 */
export default function ChatPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <DisplayHeading>Chat</DisplayHeading>
        <p className="max-w-prose text-fg-muted">
          Tell the assistant what you changed and it updates the rig and writes
          the history entry for you. Ask it a question later and it answers from
          your own log.
        </p>
      </div>

      <Card className="flex flex-col gap-4">
        <SectionHeading>Things you will be able to say</SectionHeading>
        <ul className="flex flex-col gap-3">
          {examples.map((example) => (
            <li
              key={example}
              className="max-w-[90%] self-start rounded-card bg-surface-raised px-4 py-3"
            >
              {example}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex flex-col items-start gap-4">
        <SectionHeading>Chat needs an account</SectionHeading>
        <p className="text-fg-muted">
          The assistant works on a garage saved to your account, not one saved
          in a browser. Everything else works in guest mode.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className={buttonStyles()}>
            Create an account
          </Link>
          <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
            Log in
          </Link>
        </div>
      </Card>
    </div>
  );
}
