"use client";

import { cn } from "@rc-fleets/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCurrent, primaryNav } from "@/lib/nav";

/**
 * Primary links in the top bar from tablet width up: plain text, with a red
 * line under the current one.
 */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden self-stretch sm:block">
      <ul className="flex h-full items-stretch">
        {primaryNav.map((item) => {
          const current = isCurrent(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex h-full items-center px-3 text-[0.9375rem] font-semibold text-fg-muted transition-colors hover:text-fg",
                  current &&
                    "text-fg shadow-[inset_0_-3px_0_var(--color-brand)]",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
