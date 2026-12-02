import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
} from "@tabler/icons-react";
import type { FormStatusState } from "@/lib/forms";

const icons = {
  success: IconCircleCheck,
  error: IconAlertTriangle,
  info: IconInfoCircle,
} as const;

/**
 * Announces the result of an action. The live region is always in the page
 * with a fixed role, so screen readers pick up the message when it appears.
 * While it is empty it is taken out of the layout, so it adds no stray gap
 * to the form or card around it. Tones differ by icon and wording, not only
 * by colour.
 */
export function FormStatus({ status }: { status: FormStatusState | null }) {
  const StatusIcon = status ? icons[status.tone] : null;
  return (
    <div role="status" className={status ? undefined : "sr-only"}>
      {status && StatusIcon ? (
        <p
          className={
            status.tone === "error"
              ? "flex items-start gap-2 font-medium text-danger-text"
              : "flex items-start gap-2 font-medium"
          }
        >
          <StatusIcon aria-hidden className="mt-0.5 size-5 shrink-0" />
          {status.message}
        </p>
      ) : null}
    </div>
  );
}
