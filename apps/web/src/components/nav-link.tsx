"use client";

import { cn } from "@rc-fleets/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrent, primaryNav } from "@/lib/nav";

/** Pill navigation shown in the header from tablet width up. */
export function NavPills() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden sm:block">
      <ul className="flex items-center gap-1 rounded-full bg-surface-raised/60 p-1">
        {primaryNav.map((item) => {
          const current = isCurrent(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold text-fg-muted transition-colors hover:text-fg",
                  current && "bg-surface text-fg shadow-card",
                )}
              >
                <item.icon aria-hidden className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
