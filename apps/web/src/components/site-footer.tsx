"use client";

import { brand } from "@rc-fleets/core";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAppRoute } from "@/lib/nav";

const links = [
  { href: "/garage", label: "Garage" },
  { href: "/gear", label: "Gear" },
  { href: "/history", label: "History" },
  { href: "/chat", label: "Chat" },
  { href: "/settings", label: "Settings" },
  { href: "/login", label: "Log in" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/**
 * The footer of the marketing, legal and account pages. The working screens
 * leave it out: their navigation already reaches every section, the chat
 * dock sits where it would be, and the legal links are in the sidebar, the
 * More menu and Settings instead.
 */
// The current year. A page built last year can briefly disagree with the
// browser around New Year, so that one line is allowed to differ.
const copyrightYear = new Date().getFullYear();

export function SiteFooter() {
  const pathname = usePathname();
  if (isAppRoute(pathname)) return null;
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 sm:px-6">
        <p suppressHydrationWarning className="text-[0.9375rem] text-fg-muted">
          &copy; {copyrightYear} {brand.name}. {brand.tagline}
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center px-2 text-[0.9375rem] font-medium text-fg-muted hover:text-fg hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
