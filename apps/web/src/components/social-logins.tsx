"use client";

import type { SocialProviderId } from "@rc-fleets/core";
import { Button } from "@rc-fleets/ui";
import {
  IconBrandApple,
  IconBrandDiscord,
  IconBrandFacebook,
} from "@tabler/icons-react";
import { useState, type ComponentType, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { accountsOpen, getAuthClient } from "@/lib/auth";
import type { FormStatusState } from "@/lib/forms";
import { enabledSocialProviders } from "@/lib/social-login";
import { FormStatus } from "./form-status";

interface MarkProps {
  className?: string;
}

/** Google asks for its mark in its own four colours, on any background. */
function GoogleMark({ className }: MarkProps) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden className={className}>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

const marks: Record<SocialProviderId, ComponentType<MarkProps>> = {
  google: GoogleMark,
  apple: IconBrandApple,
  facebook: IconBrandFacebook,
  discord: IconBrandDiscord,
};

export interface SocialLoginsProps {
  /** Which screen the buttons are on, for analytics. */
  from: "login" | "signup";
  /** The email form, shown under the buttons. */
  children: ReactNode;
}

/**
 * "Continue with Google" style buttons above the email form. Renders only
 * the form when no service is switched on, so the screens look as they did.
 */
export function SocialLogins({ from, children }: SocialLoginsProps) {
  const [pending, setPending] = useState<SocialProviderId | null>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);

  if (!accountsOpen || enabledSocialProviders.length === 0) return children;

  async function start(provider: SocialProviderId) {
    if (pending) return;
    setPending(provider);
    setStatus(null);
    track("Social Login Started", { provider, from });
    const result = await getAuthClient().signInWith(provider);
    // On success the browser is already leaving for the service.
    if (result.ok) return;
    setPending(null);
    setStatus({
      tone: "error",
      message:
        "That sign-in could not be started. Try again, or use your email below.",
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {enabledSocialProviders.map((provider) => {
          const Mark = marks[provider.id];
          return (
            <Button
              key={provider.id}
              variant="secondary"
              aria-disabled={pending !== null}
              className="w-full border border-border-strong"
              onClick={() => void start(provider.id)}
            >
              <Mark className="size-5 shrink-0" />
              {pending === provider.id
                ? `Opening ${provider.name}…`
                : `Continue with ${provider.name}`}
            </Button>
          );
        })}
        <FormStatus status={status} />
      </div>
      <p className="flex items-center gap-3 text-[0.9375rem] text-fg-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        or use your email
      </p>
      {children}
    </div>
  );
}
