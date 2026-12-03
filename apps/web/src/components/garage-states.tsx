import { buttonStyles, DisplayHeading } from "@rc-fleets/ui";
import Link from "next/link";

/** Shown for the moment before the garage has been read from the browser. */
export function GarageLoading() {
  return (
    <p role="status" className="py-16 text-center text-fg-muted">
      Loading your garage…
    </p>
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
