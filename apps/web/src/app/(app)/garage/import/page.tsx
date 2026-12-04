import type { Metadata } from "next";
import { ImportScreen } from "@/components/import-screen";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Import rigs" };

// Whether the assistant is on depends on the server's settings, so this is
// read on each visit instead of being fixed when the site is built.
export const dynamic = "force-dynamic";

export default function ImportPage() {
  return <ImportScreen assistantEnabled={features.assistant} />;
}
