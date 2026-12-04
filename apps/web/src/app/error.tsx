"use client";

import * as Sentry from "@sentry/nextjs";
import { Button, buttonStyles, DisplayHeading } from "@rc-fleets/ui";
import Link from "next/link";
import { useEffect } from "react";

/**
 * Shown in place of a page that hit an unexpected error while drawing. The
 * rest of the site (navigation, other pages) keeps working, and nothing
 * saved is affected: the garage lives in the database or the browser, not
 * in the page.
 */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // For whoever opens the browser console to report it.
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col items-start gap-5 px-4 py-10 sm:px-6">
      <DisplayHeading>Something went wrong</DisplayHeading>
      <p className="max-w-prose text-fg-muted">
        This page hit a problem and could not be shown. Your garage is safe:
        nothing you saved has been lost. Try again, and if it keeps happening,
        tell us what you were doing from Feedback.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/garage" className={buttonStyles({ variant: "secondary" })}>
          Back to the garage
        </Link>
      </div>
    </div>
  );
}
