import { redactReport } from "@rc-fleets/core";
import type { BrowserOptions, ErrorEvent } from "@sentry/nextjs";

/*
 * Error reports go to Sentry, on its free plan, only when
 * NEXT_PUBLIC_SENTRY_DSN is set. Without it nothing is sent anywhere.
 *
 * Only errors are reported: no performance tracing, no session replays, no
 * user details. Every report is redacted first, so a pasted AI key, a
 * password, an email address or a private share link never leaves the site.
 */

export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

/** Drops a report's request, user and bodies, and hides secrets in the rest. */
export function scrubReport(event: ErrorEvent): ErrorEvent {
  return redactReport(event);
}

/** Settings shared by the browser and the server. */
export const sentryOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? "development",
  // Errors only. Tracing would use the plan's quota for nothing we need yet.
  tracesSampleRate: 0,
  // Collect nothing about the person or their requests. Stack frame
  // variables are off too: on the server they could hold an AI key.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  // A loop of the same failure should not use up the month's quota.
  maxBreadcrumbs: 30,
  beforeSend: scrubReport,
  beforeBreadcrumb: (breadcrumb) =>
    // Console noise and request bodies say little and can hold personal text.
    breadcrumb.category === "console" ? null : redactReport(breadcrumb),
} satisfies BrowserOptions;
