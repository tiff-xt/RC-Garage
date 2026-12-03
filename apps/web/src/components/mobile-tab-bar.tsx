"use client";

import { cn } from "@rc-fleets/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAppRoute, isCurrent, primaryNav } from "@/lib/nav";
import { useAttention } from "@/lib/use-attention";

/**
 * Thumb-reach navigation for phones, shown on the app screens only. A spacer
 * the same height keeps the end of the page from hiding behind the bar.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const dueCount = useAttention()?.due.length ?? 0;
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
                  <span className="relative">
                    <item.icon aria-hidden className="size-6" />
                    {item.href === "/garage" && dueCount > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 min-w-4.5 rounded-full bg-brand px-1 text-center text-[0.6875rem] leading-4.5 font-bold text-on-brand">
                        {dueCount}
                        <span className="sr-only"> due</span>
                      </span>
                    ) : null}
                  </span>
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
