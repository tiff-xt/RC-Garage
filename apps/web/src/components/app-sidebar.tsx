"use client";

import { brand, selectGarageRows } from "@rc-fleets/core";
import { Badge, cn, Logo, LogoMark } from "@rc-fleets/ui";
import {
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLogin2,
  IconLogout,
  IconMessageReport,
  IconMoon,
  IconPlus,
  IconSettings,
  IconSun,
  IconUserPlus,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useMemo } from "react";
import { getAuthClient } from "@/lib/auth";
import { isAppRoute, isCurrent, primaryNav } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { setSidebarCollapsed, useSidebarCollapsed } from "@/lib/sidebar";
import { useAttention } from "@/lib/use-attention";
import { useGarage } from "@/lib/use-garage";
import { openFeedback } from "./feedback";

const itemClass =
  "flex min-h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-[0.9375rem] font-semibold text-fg-muted transition-colors hover:bg-surface-raised hover:text-fg";
/** As a rail: a centred icon, with the label kept for screen readers. */
const railClass = "justify-center px-0";
// The current item: a filled row with its icon in the brand red.
const currentClass = "bg-surface-raised text-fg [&_svg]:text-brand-text";

/** The rigs still in the garage, favourites first, each one click away. */
function RigLinks({ pathname }: { pathname: string }) {
  const garage = useGarage();
  const data = garage?.data;
  const ownerId = garage?.ownerId;
  const rigs = useMemo(
    () =>
      data && ownerId
        ? selectGarageRows(data, ownerId).filter((row) => !row.sold)
        : [],
    [data, ownerId],
  );

  return (
    <nav aria-label="Rigs" className="flex min-h-0 flex-1 flex-col gap-0.5">
      <h2 className="px-2.5 pt-4 pb-1 text-xs font-semibold text-fg-muted">
        Rigs
      </h2>
      <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
        {rigs.map((row) => {
          const href = `/garage/${row.vehicle.id}`;
          const current = pathname === href;
          return (
            <li key={row.vehicle.id}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  itemClass,
                  "min-h-8 justify-between font-medium",
                  current && currentClass,
                )}
              >
                <span className="truncate">{row.vehicle.name}</span>
                {row.dueCount > 0 ? (
                  <Badge className="shrink-0 bg-brand text-on-brand">
                    {row.dueCount} due
                  </Badge>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/garage/new"
        className={cn(itemClass, "min-h-8 shrink-0 text-secondary")}
      >
        <IconPlus aria-hidden className="size-4" />
        Add rig
      </Link>
    </nav>
  );
}

/**
 * Navigation for the working screens on wide displays: the four sections,
 * every rig, and the account actions, down the left edge. It collapses to a
 * rail of icons to give the page more room. Phones and tablets use the top
 * bar and the tab bar instead.
 */
export function AppSidebar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const session = useSession();
  const router = useRouter();
  const rail = useSidebarCollapsed();
  const dueCount = useAttention()?.due.length ?? 0;
  if (!isAppRoute(pathname)) return null;
  const item = cn(itemClass, rail && railClass);
  const label = rail ? "sr-only" : undefined;

  return (
    <aside
      aria-label="App"
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden w-(--sidebar-w) flex-col gap-0.5 border-r border-border bg-surface py-3 lg:flex",
        rail ? "px-2" : "px-2.5",
      )}
    >
      <div
        className={cn(
          "flex items-center pb-3",
          rail ? "justify-center" : "gap-2 pl-1.5",
        )}
      >
        <Link
          href="/"
          aria-label={`${brand.name} home`}
          className="inline-flex min-h-9 items-center rounded-control"
        >
          {rail ? (
            <LogoMark />
          ) : (
            <Logo name={brand.name} className="whitespace-nowrap" />
          )}
        </Link>
        {brand.stage === "beta" && !rail ? (
          <Badge tone="info">Beta</Badge>
        ) : null}
      </div>

      <nav aria-label="Main">
        <ul className="flex flex-col gap-0.5">
          {primaryNav.map((entry) => {
            // A rig's own page is marked in the rig list, not here.
            const current =
              entry.href === "/garage"
                ? pathname === "/garage" ||
                  pathname === "/garage/new" ||
                  pathname === "/garage/import"
                : isCurrent(pathname, entry.href);
            return (
              <li key={entry.href}>
                <Link
                  href={entry.href}
                  aria-current={current ? "page" : undefined}
                  title={rail ? entry.label : undefined}
                  className={cn(item, current && currentClass)}
                >
                  <span className="relative flex shrink-0">
                    <entry.icon aria-hidden className="size-5" />
                    {rail && entry.href === "/garage" && dueCount > 0 ? (
                      <span
                        aria-hidden
                        className="absolute -top-1 -right-1 size-2.5 rounded-full bg-brand"
                      />
                    ) : null}
                  </span>
                  <span className={label}>{entry.label}</span>
                  {entry.href === "/garage" && dueCount > 0 ? (
                    <Badge
                      className={cn(
                        "ml-auto bg-brand text-on-brand",
                        rail && "sr-only",
                      )}
                    >
                      {dueCount} due
                    </Badge>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* The rig list needs the width; the rail keeps to the sections. */}
      {rail ? <div className="flex-1" /> : <RigLinks pathname={pathname} />}

      <ul className="flex shrink-0 flex-col gap-0.5 border-t border-border pt-2">
        {session.status === "guest" && !rail ? (
          <li className="px-2.5 pb-2 text-sm text-fg-muted">
            <span className="font-semibold text-fg">Guest mode.</span> Saved on
            this device only.
          </li>
        ) : null}
        <li>
          <button
            type="button"
            aria-expanded={!rail}
            title={rail ? "Expand the sidebar" : undefined}
            className={item}
            onClick={() => {
              setSidebarCollapsed(!rail);
            }}
          >
            {rail ? (
              <IconLayoutSidebarLeftExpand
                aria-hidden
                className="size-5 shrink-0"
              />
            ) : (
              <IconLayoutSidebarLeftCollapse
                aria-hidden
                className="size-5 shrink-0"
              />
            )}
            <span className={label}>
              {rail ? "Expand the sidebar" : "Collapse the sidebar"}
            </span>
          </button>
        </li>
        <li>
          <button
            type="button"
            title={rail ? "Feedback" : undefined}
            className={item}
            onClick={() => {
              openFeedback("menu");
            }}
          >
            <IconMessageReport aria-hidden className="size-5 shrink-0" />
            <span className={label}>Feedback</span>
          </button>
        </li>
        <li>
          {/* Both icons are rendered and CSS picks one, so the server and
              browser markup match whatever the theme is. */}
          <button
            type="button"
            title={rail ? "Switch theme" : undefined}
            className={item}
            onClick={() => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
            }}
          >
            <IconSun
              aria-hidden
              className="hidden size-5 shrink-0 dark:block"
            />
            <IconMoon aria-hidden className="size-5 shrink-0 dark:hidden" />
            <span className={label}>
              <span className="hidden dark:inline">Light theme</span>
              <span className="dark:hidden">Dark theme</span>
            </span>
          </button>
        </li>
        <li>
          <Link
            href="/settings"
            aria-current={isCurrent(pathname, "/settings") ? "page" : undefined}
            title={rail ? "Settings" : undefined}
            className={cn(
              item,
              isCurrent(pathname, "/settings") && currentClass,
            )}
          >
            <IconSettings aria-hidden className="size-5 shrink-0" />
            <span className={label}>Settings</span>
          </Link>
        </li>
        {session.status === "user" ? (
          <>
            <li>
              <button
                type="button"
                title={rail ? "Log out" : undefined}
                className={item}
                onClick={() => {
                  void getAuthClient()
                    .signOut()
                    .then(() => {
                      router.push("/");
                    });
                }}
              >
                <IconLogout aria-hidden className="size-5 shrink-0" />
                <span className={label}>Log out</span>
              </button>
            </li>
            {rail ? null : (
              <li
                className="truncate px-2.5 pt-1 text-xs text-fg-muted"
                title={session.email}
              >
                {session.email}
              </li>
            )}
          </>
        ) : session.status === "guest" ? (
          <>
            <li>
              <Link
                href="/signup"
                title={rail ? "Create an account" : undefined}
                className={cn(item, "text-secondary")}
              >
                <IconUserPlus aria-hidden className="size-5 shrink-0" />
                <span className={label}>Create an account</span>
              </Link>
            </li>
            <li>
              <Link
                href="/login"
                title={rail ? "Log in" : undefined}
                className={item}
              >
                <IconLogin2 aria-hidden className="size-5 shrink-0" />
                <span className={label}>Log in</span>
              </Link>
            </li>
          </>
        ) : null}
        {rail ? null : (
          <li className="flex gap-3 px-2.5 pt-2 text-xs text-fg-muted">
            <Link href="/privacy" className="hover:text-fg hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-fg hover:underline">
              Terms
            </Link>
          </li>
        )}
      </ul>
    </aside>
  );
}
