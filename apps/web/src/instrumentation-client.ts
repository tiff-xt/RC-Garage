import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/error-reporting";

// Error reports from the browser. Off unless NEXT_PUBLIC_SENTRY_DSN is set.
Sentry.init({
  ...sentryOptions,
  // Errors from browser extensions and other sites are not ours to fix.
  allowUrls: [/rcfleets\.com/, /\.vercel\.app/, /localhost/],
  ignoreErrors: [
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
  ],
});
