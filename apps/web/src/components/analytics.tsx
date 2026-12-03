"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { identify, pageKind, track } from "@/lib/analytics";
import { useSession } from "@/lib/session";

/**
 * Reports page views and keeps analytics in step with who is signed in.
 * Renders nothing, and does nothing unless analytics is switched on.
 */
export function Analytics() {
  const pathname = usePathname();
  const session = useSession();
  const userId = session.status === "user" ? session.userId : null;
  const known = session.status !== "loading";

  useEffect(() => {
    if (known) identify(userId);
  }, [known, userId]);

  useEffect(() => {
    track("Page Viewed", { page: pageKind(pathname) });
  }, [pathname]);

  return null;
}
