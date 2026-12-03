"use client";

import { Button, buttonStyles } from "@rc-garage/ui";
import {
  IconMessageReport,
  IconMoon,
  IconSettings,
  IconSun,
} from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { getAuthClient } from "@/lib/auth";
import { useSession } from "@/lib/session";
import { openFeedback } from "./feedback";

/**
 * The secondary actions laid out in the header on wide screens. On phones
 * the same actions live in the More menu instead.
 */
export function HeaderActions() {
  const { resolvedTheme, setTheme } = useTheme();
  const session = useSession();
  const router = useRouter();

  return (
    <div className="hidden items-center gap-1 md:flex">
      <Button
        variant="ghost"
        onClick={() => {
          openFeedback("menu");
        }}
      >
        <IconMessageReport aria-hidden className="size-5" />
        Feedback
      </Button>
      {/* Both icons are rendered and CSS picks one, so the server and
          browser markup match whatever the theme is. */}
      <Button
        variant="ghost"
        className="w-11 rounded-full px-0"
        aria-label="Switch between light and dark theme"
        onClick={() => {
          setTheme(resolvedTheme === "dark" ? "light" : "dark");
        }}
      >
        <IconSun aria-hidden className="hidden size-5 dark:block" />
        <IconMoon aria-hidden className="size-5 dark:hidden" />
      </Button>
      <Link
        href="/settings"
        aria-label="Settings"
        className={buttonStyles({
          variant: "ghost",
          className: "w-11 rounded-full px-0",
        })}
      >
        <IconSettings aria-hidden className="size-5" />
      </Link>
      {session.status === "user" ? (
        <Button
          variant="ghost"
          onClick={() => {
            void getAuthClient()
              .signOut()
              .then(() => {
                router.push("/");
              });
          }}
        >
          Log out
        </Button>
      ) : session.status === "guest" ? (
        <>
          <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
            Log in
          </Link>
          <Link
            href="/signup"
            className={buttonStyles({
              variant: "secondary",
              className: "hidden lg:inline-flex",
            })}
          >
            Sign up
          </Link>
        </>
      ) : null}
    </div>
  );
}
