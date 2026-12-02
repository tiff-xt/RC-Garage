import Link from "next/link";

/**
 * Tells a guest where their data lives and what an account adds. It is the
 * steady, low-pressure signup prompt on every app screen.
 */
export function GuestBanner() {
  return (
    <aside
      aria-label="Guest mode"
      className="border-b border-border bg-surface-raised"
    >
      <p className="mx-auto max-w-5xl px-4 py-2.5 text-[0.9375rem] sm:px-6">
        <span className="font-semibold">Guest mode.</span> Your garage is saved
        on this device only.{" "}
        <Link
          href="/signup"
          className="font-semibold text-secondary underline underline-offset-2"
        >
          Create an account
        </Link>{" "}
        to back it up.
      </p>
    </aside>
  );
}
