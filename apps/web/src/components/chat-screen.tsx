"use client";

import { Card } from "@rc-garage/ui";
import type { ReactNode } from "react";
import { useSession } from "@/lib/session";
import { ChatPanel } from "./chat-panel";

export interface ChatScreenProps {
  /** Whether the assistant is switched on for this deployment. */
  enabled: boolean;
  /** Shown to guests, and to everyone while the assistant is off. */
  preview: ReactNode;
}

/** The Chat page's body: the live assistant, or the preview that explains it. */
export function ChatScreen({ enabled, preview }: ChatScreenProps) {
  const session = useSession();
  if (!enabled || session.status !== "user") return preview;
  return (
    <Card>
      <ChatPanel />
    </Card>
  );
}
