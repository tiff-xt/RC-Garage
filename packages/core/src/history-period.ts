import { localDay } from "./batteries";

/*
 * Narrowing a history to a stretch of time: the last so many days, one
 * calendar year, or a range of days. Days are the person's own calendar
 * days, as yyyy-mm-dd, so an entry made late in the evening stays on the
 * day they made it.
 */

export type HistoryPeriod =
  | { kind: "all" }
  | { kind: "days"; days: number }
  | { kind: "year"; year: number }
  | { kind: "range"; from?: string | undefined; to?: string | undefined };

export interface DayBounds {
  /** First day included, if there is a start. */
  from?: string;
  /** Last day included, if there is an end. */
  to?: string;
}

const isDay = (value: string | undefined): value is string =>
  value !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** The first and last day a period covers. Either end may be open. */
export function periodBounds(
  period: HistoryPeriod,
  now: Date = new Date(),
): DayBounds {
  switch (period.kind) {
    case "all":
      return {};
    case "days": {
      const start = new Date(now);
      start.setDate(start.getDate() - Math.max(0, period.days - 1));
      return { from: localDay(start.toISOString()) };
    }
    case "year":
      return {
        from: `${String(period.year)}-01-01`,
        to: `${String(period.year)}-12-31`,
      };
    case "range": {
      const from = isDay(period.from) ? period.from : undefined;
      const to = isDay(period.to) ? period.to : undefined;
      // Dates entered the wrong way round still mean the stretch between.
      if (from && to && from > to) return { from: to, to: from };
      return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
    }
  }
}

/** True when a moment falls on a day inside the bounds. */
export function inBounds(occurredAt: string, bounds: DayBounds): boolean {
  if (bounds.from === undefined && bounds.to === undefined) return true;
  const day = localDay(occurredAt);
  return (
    (bounds.from === undefined || day >= bounds.from) &&
    (bounds.to === undefined || day <= bounds.to)
  );
}

/** The calendar years that have entries, newest first. */
export function historyYears(
  entries: readonly { occurredAt: string }[],
): number[] {
  const years = new Set<number>();
  for (const entry of entries) {
    years.add(Number(localDay(entry.occurredAt).slice(0, 4)));
  }
  return [...years].sort((a, b) => b - a);
}
