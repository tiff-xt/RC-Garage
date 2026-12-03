import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export interface TextFieldProps extends Omit<
  ComponentPropsWithRef<"input">,
  "id"
> {
  label: string;
  /** Extra guidance shown under the label and read out with the input. */
  hint?: string;
  /** Error message. Shown with an "Error:" prefix so it never relies on colour. */
  error?: string;
  /** Hides the label visually while keeping it for screen readers. */
  hideLabel?: boolean;
}

/** Text input that always has a real, associated label. */
export function TextField({
  label,
  hint,
  error,
  hideLabel = false,
  className,
  ...props
}: TextFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        className={cn("text-sm font-semibold", hideLabel && "sr-only")}
      >
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className="min-h-11 w-full min-w-0 rounded-control border border-border-strong bg-surface px-3 text-base text-fg placeholder:text-fg-muted"
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-sm font-medium text-danger-text">
          <span className="font-semibold">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface SelectFieldProps extends Omit<
  ComponentPropsWithRef<"select">,
  "id"
> {
  label: string;
  options: readonly { value: string; label: string }[];
  error?: string;
}

/** Native select with an associated label. Native keeps it fully accessible. */
export function SelectField({
  label,
  options,
  error,
  className,
  ...props
}: SelectFieldProps) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {/* The browser's own arrow ignores the rounded corner and padding, so
          it is replaced with one drawn here, inset like the text. */}
      <div className="relative">
        <select
          id={id}
          aria-describedby={errorId}
          aria-invalid={error ? true : undefined}
          className="min-h-11 w-full min-w-0 appearance-none rounded-control border border-border-strong bg-surface pr-10 pl-3 text-base text-fg"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-fg-muted"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-danger-text">
          <span className="font-semibold">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface TextAreaFieldProps extends Omit<
  ComponentPropsWithRef<"textarea">,
  "id"
> {
  label: string;
  hint?: string;
  error?: string;
}

/** Multi-line text input with an associated label. */
export function TextAreaField({
  label,
  hint,
  error,
  className,
  rows = 3,
  ...props
}: TextAreaFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
      <textarea
        id={id}
        rows={rows}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className="w-full min-w-0 rounded-control border border-border-strong bg-surface px-3 py-2.5 text-base text-fg placeholder:text-fg-muted"
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-sm font-medium text-danger-text">
          <span className="font-semibold">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface FilterSelectProps extends Omit<
  ComponentPropsWithRef<"select">,
  "id" | "children"
> {
  /** Names the control for screen readers. Not shown. */
  label: string;
  options: readonly { value: string; label: string }[];
}

/**
 * A short select for a filter bar. It is filled like a secondary button,
 * with no outline, and draws its own arrow inside the padding. The label is
 * read out but not shown, since the selected option says what it is.
 */
export function FilterSelect({
  label,
  options,
  className,
  ...props
}: FilterSelectProps) {
  const id = useId();
  return (
    <div className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        className="min-h-9 w-full min-w-0 cursor-pointer appearance-none truncate rounded-control bg-surface-raised pr-8 pl-3 text-sm font-medium text-fg transition-colors hover:bg-border-strong/25"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-muted"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}
