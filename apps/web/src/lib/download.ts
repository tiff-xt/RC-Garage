import type { HistoryEntry } from "@rc-garage/core";
import { toDateInputValue } from "./dates";
import { eventTypeLabels } from "./vehicle-types";

/** Saves text as a file on the person's device. */
export function downloadFile(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | null): string {
  const text = value ?? "";
  // A leading =, +, - or @ would be run as a formula by spreadsheet apps.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** History as CSV, one row per entry, for spreadsheets. */
export function historyToCsv(entries: HistoryEntry[]): string {
  const header = ["Date", "Rig", "Type", "Summary", "Before", "After", "Notes"];
  const rows = entries.map((entry) =>
    [
      toDateInputValue(entry.occurredAt),
      entry.vehicleName,
      eventTypeLabels[entry.type],
      entry.summary,
      entry.before,
      entry.after,
      entry.detail,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...rows].join("\r\n");
}
