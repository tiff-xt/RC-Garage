import { brand } from "@rc-fleets/core";
import Link from "next/link";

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

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-6 sm:px-6">
        <p className="text-[0.9375rem] text-fg-muted">
          {brand.name}. {brand.tagline}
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
