"use client";

import { isNewAccount } from "@rc-fleets/core";
import { buttonStyles } from "@rc-fleets/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";
import { useSession } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";

/** Records whether this was a new account or a returning one. */
async function recordSignIn(): Promise<void> {
  const { data } = (await getSupabase()?.auth.getSession()) ?? {};
  const user = data?.session?.user;
  if (!user) return;
  const method = user.app_metadata.provider ?? "unknown";
  track(isNewAccount(user.created_at) ? "Signed Up" : "Logged In", { method });
}

/**
 * Where a sign-in service sends people back to. Waits for the session to
 * arrive, then moves on to the garage. If no session arrives, the sign-in
 * was cancelled or refused, and the screen says so.
 */
export function SignedInScreen() {
  const session = useSession();
  const router = useRouter();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || session.status === "loading") return;
    handled.current = true;
    if (session.status === "user") {
      void recordSignIn().finally(() => {
        router.replace("/garage");
      });
    } else {
      track("Social Login Failed");
    }
  }, [session.status, router]);

  if (session.status !== "guest") {
    return (
      <p role="status" className="font-medium">
        Finishing sign-in…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p role="alert" className="font-medium">
        You were not signed in. The sign-in was cancelled, or the service did
        not confirm your account.
      </p>
      <Link
        href="/login"
        className={buttonStyles({
          variant: "confirm",
          className: "self-start",
        })}
      >
        Back to log in
      </Link>
    </div>
  );
}
