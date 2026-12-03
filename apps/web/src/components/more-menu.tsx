"use client";

import { Button, cn } from "@rc-fleets/ui";
import {
  IconDotsVertical,
  IconFileText,
  IconLogin2,
  IconLogout,
  IconMessageReport,
  IconMoon,
  IconSettings,
  IconShieldLock,
  IconSun,
  IconUserPlus,
  type Icon,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getAuthClient } from "@/lib/auth";
import { isAppRoute, primaryNav } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { openFeedback } from "./feedback";

const itemClass =
  "flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left font-medium text-fg transition-colors hover:bg-surface-raised";

function MenuLink({
  href,
  icon: ItemIcon,
  onNavigate,
  className,
  children,
}: {
  href: string;
  icon: Icon;
  onNavigate: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <li className={className}>
      <Link href={href} onClick={onNavigate} className={itemClass}>
        <ItemIcon aria-hidden className="size-5 text-fg-muted" />
        {children}
      </Link>
    </li>
  );
}

/**
 * Everything that is not a primary destination: settings, the theme switch
 * and the account links. A button that shows and hides a short list of
 * links, closing on Escape, on an outside click and after a choice.
 */
export function MoreMenu() {
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // On phones the primary links are in the tab bar when it is showing, and
  // in this menu when it is not.
  const tabBarShowing = isAppRoute(pathname);
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={buttonRef}
        variant="ghost"
        className="w-11 rounded-full px-0"
        aria-label="More"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        <IconDotsVertical aria-hidden className="size-5" />
      </Button>
      <div
        id={panelId}
        hidden={!open}
        className={cn(
          "absolute top-full right-0 z-50 mt-2 w-64 origin-top-right rounded-card border border-border bg-surface p-2 shadow-card",
          open && "animate-pop-in",
        )}
      >
        {/* Built only while open: the theme is unknown on the server, so
            rendering this early would not match what the browser draws. */}
        {open ? (
          <ul className="flex flex-col">
            {tabBarShowing
              ? null
              : primaryNav.map((item) => (
                  <MenuLink
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    onNavigate={close}
                    className="sm:hidden"
                  >
                    {item.label}
                  </MenuLink>
                ))}
            <MenuLink href="/settings" icon={IconSettings} onNavigate={close}>
              Settings
            </MenuLink>
            <li>
              <button
                type="button"
                className={itemClass}
                onClick={() => {
                  setTheme(isDark ? "light" : "dark");
                }}
              >
                {isDark ? (
                  <IconSun aria-hidden className="size-5 text-fg-muted" />
                ) : (
                  <IconMoon aria-hidden className="size-5 text-fg-muted" />
                )}
                {isDark ? "Switch to light theme" : "Switch to dark theme"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className={itemClass}
                onClick={() => {
                  close();
                  openFeedback("menu");
                }}
              >
                <IconMessageReport
                  aria-hidden
                  className="size-5 text-fg-muted"
                />
                Send feedback
              </button>
            </li>
            {tabBarShowing ? (
              // The working screens have no footer, so the legal pages are
              // linked from here.
              <>
                <MenuLink
                  href="/privacy"
                  icon={IconShieldLock}
                  onNavigate={close}
                >
                  Privacy
                </MenuLink>
                <MenuLink href="/terms" icon={IconFileText} onNavigate={close}>
                  Terms
                </MenuLink>
              </>
            ) : null}
            <li aria-hidden className="my-2 border-t border-border" />
            {session.status === "user" ? (
              <li>
                <button
                  type="button"
                  className={itemClass}
                  onClick={() => {
                    close();
                    void getAuthClient()
                      .signOut()
                      .then(() => {
                        router.push("/");
                      });
                  }}
                >
                  <IconLogout aria-hidden className="size-5 text-fg-muted" />
                  Log out
                </button>
              </li>
            ) : (
              <>
                <MenuLink href="/login" icon={IconLogin2} onNavigate={close}>
                  Log in
                </MenuLink>
                <MenuLink href="/signup" icon={IconUserPlus} onNavigate={close}>
                  Create an account
                </MenuLink>
              </>
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
