import { describe, expect, it } from "vitest";
import { historyYears, inBounds, periodBounds } from "./history-period";

/** A moment at local midday, so the day is the same in any time zone. */
const at = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12).toISOString();

describe("history periods", () => {
  const now = new Date(2026, 11, 3, 18);

  it("has no bounds for all time", () => {
    expect(periodBounds({ kind: "all" }, now)).toEqual({});
    expect(inBounds(at(2019, 1, 1), {})).toBe(true);
  });

  it("counts back a number of days, today included", () => {
    const bounds = periodBounds({ kind: "days", days: 30 }, now);
    expect(bounds).toEqual({ from: "2026-11-04" });
    expect(inBounds(at(2026, 11, 4), bounds)).toBe(true);
    expect(inBounds(at(2026, 11, 3), bounds)).toBe(false);
    expect(inBounds(at(2026, 12, 3), bounds)).toBe(true);
  });

  it("covers one calendar year", () => {
    const bounds = periodBounds({ kind: "year", year: 2025 }, now);
    expect(inBounds(at(2025, 1, 1), bounds)).toBe(true);
    expect(inBounds(at(2025, 12, 31), bounds)).toBe(true);
    expect(inBounds(at(2026, 1, 1), bounds)).toBe(false);
    expect(inBounds(at(2024, 12, 31), bounds)).toBe(false);
  });

  it("takes a range with either end open, or the wrong way round", () => {
    const from = periodBounds({ kind: "range", from: "2026-06-01" }, now);
    expect(inBounds(at(2026, 5, 31), from)).toBe(false);
    expect(inBounds(at(2026, 6, 1), from)).toBe(true);

    const to = periodBounds({ kind: "range", to: "2026-06-01" }, now);
    expect(inBounds(at(2026, 6, 1), to)).toBe(true);
    expect(inBounds(at(2026, 6, 2), to)).toBe(false);

    expect(
      periodBounds(
        { kind: "range", from: "2026-08-01", to: "2026-06-01" },
        now,
      ),
    ).toEqual({ from: "2026-06-01", to: "2026-08-01" });
    // Anything that is not a day is ignored.
    expect(periodBounds({ kind: "range", from: "soon" }, now)).toEqual({});
  });

  it("lists the years that have entries, newest first", () => {
    expect(
      historyYears([
        { occurredAt: at(2024, 3, 1) },
        { occurredAt: at(2026, 3, 1) },
        { occurredAt: at(2024, 9, 1) },
      ]),
    ).toEqual([2026, 2024]);
  });
});
