"use client";

import { cn } from "@rc-garage/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export interface NavLinkProps {
  href: string;
  /** Other path prefixes that should also mark this link as current. */
  matchPrefixes?: readonly string[];
  children: ReactNode;
}

/** Header link that marks the current section for sighted and screen reader users. */
export function NavLink({ href, matchPrefixes = [], children }: NavLinkProps) {
  const pathname = usePathname();
  const isCurrent =
    pathname === href ||
    (href !== "/" && pathname.startsWith(`${href}/`)) ||
    matchPrefixes.some((prefix) => pathname.startsWith(prefix));

  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-control border-b-2 border-transparent px-3 font-semibold text-fg-muted hover:text-fg",
        isCurrent && "border-brand text-fg",
      )}
    >
      {children}
    </Link>
  );
}
