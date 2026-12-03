import { buttonStyles, DisplayHeading } from "@rc-fleets/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col items-start gap-5 px-4 py-10 sm:px-6">
      <DisplayHeading>Page not found</DisplayHeading>
      <p className="text-fg-muted">
        That page does not exist. It may have moved.
      </p>
      <Link href="/garage" className={buttonStyles()}>
        Back to the garage
      </Link>
    </div>
  );
}
