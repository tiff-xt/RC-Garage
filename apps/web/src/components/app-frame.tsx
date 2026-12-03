"use client";

import { cn } from "@rc-fleets/ui";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isAppRoute } from "@/lib/nav";

/**
 * Holds the page and footer. On the working screens it leaves room on wide
 * displays for the sidebar; everywhere else it does nothing.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        isAppRoute(pathname) && "lg:pl-(--sidebar-w)",
      )}
    >
      {children}
    </div>
  );
}
