import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/error-reporting";

// Error reports from the server. Off unless NEXT_PUBLIC_SENTRY_DSN is set.
export function register() {
  Sentry.init(sentryOptions);
}

/** Reports errors thrown while rendering pages or answering API requests. */
export const onRequestError = Sentry.captureRequestError;
