import type { Metadata } from "next";
import { GarageScreen } from "@/components/garage-screen";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Garage" };

// Whether the assistant is on depends on the server's settings, so this is
// read on each visit instead of being fixed when the site is built. Built
// ahead of time, the page could be made before the assistant's key was
// there and then never show the chat bar.
export const dynamic = "force-dynamic";

export default function GaragePage() {
  return <GarageScreen assistantEnabled={features.assistant} />;
}
