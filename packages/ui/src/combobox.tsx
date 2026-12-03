"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type KeyboardEvent,
} from "react";
import { cn } from "./cn";

export interface ComboboxSuggestion {
  /** What goes into the field when picked. */
  value: string;
  /** A short note shown beside the value. */
  note?: string;
}

export interface ComboboxFieldProps<
  Suggestion extends ComboboxSuggestion,
> extends Omit<
  ComponentPropsWithRef<"input">,
  "id" | "value" | "defaultValue" | "onChange" | "role" | "list"
> {
  label: string;
  /** Extra guidance shown under the label and read out with the input. */
  hint?: string;
  /** Error message. Shown with an "Error:" prefix so it never relies on colour. */
  error?: string;
  /** Everything that can be suggested, in the order to show it. */
  suggestions: readonly Suggestion[];
  /** Picks the suggestions to show for what has been typed, best first. */
  search: (suggestions: readonly Suggestion[], query: string) => Suggestion[];
  defaultValue?: string;
  /** Called with the text on every change, typed or picked. */
  onValueChange?: (value: string) => void;
}

/**
 * A text field with a searchable list of suggestions under it. Picking one
 * fills the field, but the list never restricts: whatever is typed is
 * accepted as it is.
 *
 * Follows the ARIA combobox pattern: arrow keys move through the list,
 * Enter picks, Escape closes, and screen readers hear each option.
 */
export function ComboboxField<Suggestion extends ComboboxSuggestion>({
  label,
  hint,
  error,
  suggestions,
  search,
  defaultValue = "",
  onValueChange,
  className,
  ...props
}: ComboboxFieldProps<Suggestion>) {
  const id = useId();
  const listId = `${id}-list`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const [text, setText] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  /** Index of the highlighted option, or -1 when none is. */
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const matches = open ? search(suggestions, text) : [];
  const expanded = open && matches.length > 0;
  const nothingMatches = open && matches.length === 0 && text.trim() !== "";

  function change(value: string) {
    setText(value);
    onValueChange?.(value);
  }

  // A form's reset button, or form.reset(), should clear this field too.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const handleReset = () => {
      setText(defaultValue);
      onValueChange?.(defaultValue);
      setOpen(false);
      setActive(-1);
    };
    form.addEventListener("reset", handleReset);
    return () => {
      form.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, onValueChange]);

  // Keep the list, and the highlighted option, where it can be seen.
  useEffect(() => {
    if (!expanded) return;
    const target =
      active >= 0 ? list.current?.children.item(active) : list.current;
    target?.scrollIntoView({ block: "nearest" });
  }, [expanded, active]);

  function pick(suggestion: Suggestion) {
    change(suggestion.value);
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(-1);
        return;
      }
      if (matches.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      // From the text itself, Down goes to the first and Up to the last.
      const from = active === -1 && step === -1 ? matches.length : active;
      setActive((from + step + matches.length) % matches.length);
    } else if (event.key === "Enter") {
      const chosen = active >= 0 ? matches[active] : undefined;
      // With nothing highlighted, Enter is left alone so the form submits
      // with whatever was typed.
      if (expanded && chosen) {
        event.preventDefault();
        pick(chosen);
      }
    } else if (event.key === "Escape" && open) {
      // Close the list only. A second Escape reaches the dialog.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  }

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
      <div className="relative">
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={
            expanded && active >= 0 ? `${id}-option-${active}` : undefined
          }
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          value={text}
          onChange={(event) => {
            change(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setOpen(true);
          }}
          onClick={() => {
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
          onKeyDown={handleKeyDown}
          className="min-h-11 w-full min-w-0 rounded-control border border-border-strong bg-surface py-0 pr-10 pl-3 text-base text-fg placeholder:text-fg-muted"
          {...props}
        />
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
          <path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M21 21l-6 -6" />
        </svg>
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          // Reachable by script and pointer, but not a Tab stop: focus stays
          // in the input the whole time.
          tabIndex={-1}
          hidden={!expanded}
          // Keeps focus in the input while an option is being clicked.
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-control border border-border-strong bg-surface p-1 shadow-card"
        >
          {matches.map((suggestion, index) => (
            // Keyboard use goes through the input, which owns focus and points
            // at the highlighted option. That is the combobox pattern, so
            // the options take clicks only.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <div
              key={suggestion.value}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === active}
              tabIndex={-1}
              onClick={() => {
                pick(suggestion);
              }}
              onMouseMove={() => {
                setActive(index);
              }}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col justify-center rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5",
                index === active && "bg-surface-raised",
              )}
            >
              <span className="font-semibold">{suggestion.value}</span>
              {suggestion.note ? (
                <span className="text-sm text-fg-muted">{suggestion.note}</span>
              ) : null}
            </div>
          ))}
        </div>
        {nothingMatches ? (
          <p className="absolute inset-x-0 top-full z-20 mt-1 rounded-control border border-border-strong bg-surface px-3 py-2.5 text-sm text-fg-muted shadow-card">
            Not in the list. It will be saved as you typed it.
          </p>
        ) : null}
      </div>
      {/* Tells screen reader users how many suggestions there are. */}
      <p role="status" className="sr-only">
        {expanded
          ? `${matches.length} ${matches.length === 1 ? "suggestion" : "suggestions"}. Use the arrow keys to choose.`
          : nothingMatches
            ? "Not in the list. It will be saved as you typed it."
            : ""}
      </p>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-danger-text">
          <span className="font-semibold">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}
