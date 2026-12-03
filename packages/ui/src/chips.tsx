import { cn } from "./cn";

export interface ChipOption<Value extends string> {
  value: Value;
  label: string;
  /** How many things this choice would show. */
  count?: number;
}

export interface ChipGroupProps<Value extends string> {
  /** Names the group for screen readers, such as "Cell count". */
  label: string;
  options: readonly ChipOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}

/**
 * A row of small filter buttons where one is chosen at a time. Each can
 * carry a count, so the row doubles as a summary of what is there. The row
 * scrolls sideways when the choices do not fit.
 */
export function ChipGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: ChipGroupProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1", className)}
    >
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              "flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap transition-colors",
              chosen
                ? "border-fg bg-fg text-bg"
                : "border-border-strong text-fg hover:bg-surface-raised",
            )}
          >
            {option.label}
            {option.count === undefined ? null : (
              <span className={cn("font-normal", !chosen && "text-fg-muted")}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
