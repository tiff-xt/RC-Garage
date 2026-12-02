import { brand } from "@rc-garage/core";
import { Logo } from "@rc-garage/ui";
import { IconHome, IconMessage } from "@tabler/icons-react";
import Link from "next/link";
import { NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
        <Link
          href="/"
          aria-label={`${brand.name} home`}
          className="inline-flex min-h-11 items-center rounded-control"
        >
          <Logo name={brand.name} />
        </Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Main">
            <ul className="flex items-center gap-1">
              <li>
                <NavLink href="/" matchPrefixes={["/rigs"]}>
                  <IconHome aria-hidden className="size-5" />
                  Garage
                </NavLink>
              </li>
              <li>
                <NavLink href="/chat">
                  <IconMessage aria-hidden className="size-5" />
                  Chat
                </NavLink>
              </li>
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
