import { DisplayHeading } from "@rc-garage/ui";
import type { Metadata } from "next";
import { ChatPanel } from "@/components/chat-panel";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <DisplayHeading>Chat</DisplayHeading>
      <ChatPanel assistantEnabled={features.assistant} />
    </div>
  );
}
