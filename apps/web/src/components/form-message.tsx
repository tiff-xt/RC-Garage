import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";
import type { FormState } from "@/lib/form-state";

/**
 * Announces the result of a form submission. The live region is always in
 * the page with a fixed role, so screen readers pick up the message when it
 * appears. Errors and successes
 * differ by icon and wording, not only by colour.
 */
export function FormMessage({ state }: { state: FormState }) {
  const isError = state.status === "error";
  return (
    <div role="status">
      {state.message ? (
        <p
          className={
            isError
              ? "flex items-start gap-2 font-medium text-danger-text"
              : "flex items-start gap-2 font-medium"
          }
        >
          {isError ? (
            <IconAlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
          ) : (
            <IconCircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
          )}
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
