import { brand } from "@rc-garage/core";
import { buttonStyles, Logo } from "@rc-garage/ui";
import {
  IconHistory,
  IconHome,
  IconMessage,
  IconSettings,
} from "@tabler/icons-react";
import Link from "next/link";
import { NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link
          href="/"
          aria-label={`${brand.name} home`}
          className="inline-flex min-h-11 items-center rounded-control"
        >
          <Logo name={brand.name} />
        </Link>
        <div className="flex items-center gap-1 sm:order-last">
          <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
            Log in
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            className={buttonStyles({
              variant: "ghost",
              className: "w-11 px-0",
            })}
          >
            <IconSettings aria-hidden className="size-5" />
          </Link>
          <ThemeToggle />
        </div>
        <nav aria-label="Main" className="w-full sm:w-auto">
          <ul className="flex items-center gap-1">
            <li>
              <NavLink href="/garage">
                <IconHome aria-hidden className="size-5" />
                Garage
              </NavLink>
            </li>
            <li>
              <NavLink href="/history">
                <IconHistory aria-hidden className="size-5" />
                History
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
      </div>
    </header>
  );
}
