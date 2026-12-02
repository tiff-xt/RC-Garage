import { buttonStyles, DisplayHeading } from "@rc-garage/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-5">
      <DisplayHeading>Page not found</DisplayHeading>
      <p className="text-fg-muted">
        That page or rig does not exist. It may have been removed.
      </p>
      <Link href="/" className={buttonStyles()}>
        Back to the garage
      </Link>
    </div>
  );
}
