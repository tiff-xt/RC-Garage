import { Card, DisplayHeading, Notice } from "@rc-garage/ui";
import { IconInfoCircle } from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { accountsClosedMessage, accountsOpen } from "@/lib/auth";

export interface AuthShellProps {
  title: string;
  intro: string;
  children: ReactNode;
  /** Links to the neighbouring account screens, shown under the form. */
  footer: ReactNode;
  /** Optional content beside the form on wide screens, such as benefits. */
  aside?: ReactNode;
}

/** Shared frame for the login, signup and password screens. */
export function AuthShell({
  title,
  intro,
  children,
  footer,
  aside,
}: AuthShellProps) {
  return (
    <div
      className={
        aside
          ? "mx-auto grid max-w-4xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-2 md:items-start"
          : "mx-auto max-w-md px-4 py-10 sm:px-6"
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <DisplayHeading>{title}</DisplayHeading>
          <p className="text-fg-muted">{intro}</p>
        </div>
        {accountsOpen ? null : (
          <Notice icon={<IconInfoCircle aria-hidden className="size-5" />}>
            <p>{accountsClosedMessage}</p>
            <Link
              href="/garage"
              className="font-semibold text-secondary underline underline-offset-2"
            >
              Open the garage as a guest
            </Link>
          </Notice>
        )}
        <Card>{children}</Card>
        <div className="flex flex-col gap-2 text-[0.9375rem]">{footer}</div>
      </div>
      {aside}
    </div>
  );
}

/** Text link used in the footers of the account screens. */
export function AuthLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-semibold text-secondary underline underline-offset-2"
    >
      {children}
    </Link>
  );
}
