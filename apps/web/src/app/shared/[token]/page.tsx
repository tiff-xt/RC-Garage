import type { Metadata } from "next";
import { z } from "zod";
import { SharedRigView } from "@/components/shared-rig-view";
import { env } from "@/lib/env";
import { isShareToken } from "@/lib/shared-rig";

/*
 * A rig's public, read-only page. Anyone with the link can open it, with or
 * without an account. The rig itself is loaded in the browser; the server
 * only looks up its name for the title, so a pasted link shows what it is.
 */

interface PageProps {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  // Shared pages are for people with the link, not for search engines.
  const base: Metadata = { title: "Shared rig", robots: { index: false } };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return base;
  try {
    const { token } = await params;
    if (!isShareToken(token)) return base;
    // A direct call as a visitor, the same one the page makes in the browser.
    const response = await fetch(`${url}/rest/v1/rpc/get_shared_rig`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ share_token: token }),
      cache: "no-store",
    });
    const rig = z.object({ name: z.string() }).safeParse(await response.json());
    return rig.success ? { ...base, title: rig.data.name } : base;
  } catch {
    return base;
  }
}

export default async function SharedRigPage({ params }: PageProps) {
  const { token } = await params;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <SharedRigView token={token} />
    </div>
  );
}
