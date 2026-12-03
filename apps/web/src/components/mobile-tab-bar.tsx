"use client";

import { cn } from "@rc-fleets/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAppRoute, isCurrent, primaryNav } from "@/lib/nav";

/**
 * Thumb-reach navigation for phones, shown on the app screens only. A spacer
 * the same height keeps the end of the page from hiding behind the bar.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  if (!isAppRoute(pathname)) return null;

  return (
    <div className="sm:hidden">
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))]" />
      <nav
        aria-label="Main"
        className="glass fixed inset-x-0 bottom-0 z-40 border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {primaryNav.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.8125rem] font-semibold text-fg-muted",
                    current && "text-fg",
                  )}
                >
                  {current ? (
                    <span
                      aria-hidden
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-brand"
                    />
                  ) : null}
                  <item.icon aria-hidden className="size-6" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
