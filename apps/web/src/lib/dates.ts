// Dates are shown in the person's own time zone. These helpers only run in
// the browser, after the garage has loaded, so there is no server mismatch.

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** Formats an ISO timestamp as, for example, "Dec 2, 2026". */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/**
 * Formats a calendar day such as "2026-12-02" as "Dec 2, 2026". A day has
 * no time zone, so it is read as local to keep it from slipping a day.
 */
export function formatDay(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return dateFormatter.format(new Date(year, month - 1, date));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** ISO timestamp to the `yyyy-mm-dd` value a date input expects, in local time. */
export function toDateInputValue(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayInputValue(): string {
  return toDateInputValue(new Date().toISOString());
}

/**
 * Date input value to an ISO timestamp. Today keeps the current time so
 * entries logged on the same day stay in the order they were written; any
 * other day is pinned to local noon. Returns null for an invalid value.
 */
export function fromDateInputValue(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  if (value === todayInputValue()) return new Date().toISOString();
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
  );
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

/** Formats an ISO timestamp as, for example, "December 2026". */
export function formatMonth(iso: string): string {
  return monthFormatter.format(new Date(iso));
}

/** Sortable key for the calendar month of an ISO timestamp, in local time. */
export function monthKey(iso: string): string {
  return toDateInputValue(iso).slice(0, 7);
}

const monthDayFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/** Formats an ISO timestamp as, for example, "Dec 2", for use under a month heading. */
export function formatMonthDay(iso: string): string {
  return monthDayFormatter.format(new Date(iso));
}
