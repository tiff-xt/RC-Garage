import { buttonStyles, DisplayHeading } from "@rc-fleets/ui";
import Link from "next/link";

/**
 * Shown for the moment before the garage has been read. The door drawn by
 * the app layout covers the page meanwhile, so this only holds the space
 * and tells screen readers what is happening.
 */
export function GarageLoading() {
  return (
    <div className="min-h-[60dvh]">
      <p role="status" className="sr-only">
        Loading your garage
      </p>
    </div>
  );
}

export function RigNotFound() {
  return (
    <div className="flex flex-col items-start gap-5">
      <DisplayHeading>Rig not found</DisplayHeading>
      <p className="text-fg-muted">
        This rig is not in the garage on this device. It may have been deleted,
        or added on a different device or browser.
      </p>
      <Link href="/garage" className={buttonStyles()}>
        Back to the garage
      </Link>
    </div>
  );
}
