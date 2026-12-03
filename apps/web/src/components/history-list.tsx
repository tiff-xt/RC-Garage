import {
  GEAR_HISTORY_ID,
  isEntryEditable,
  type VehicleEvent,
} from "@rc-fleets/core";
import { Button } from "@rc-fleets/ui";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { formatDate, formatMonth, formatMonthDay, monthKey } from "@/lib/dates";
import { eventTypeIcons, eventTypeLabels } from "@/lib/vehicle-types";

export type ListedEntry = VehicleEvent & { vehicleName?: string };

export interface HistoryListProps {
  /** Entries, newest first. */
  entries: ListedEntry[];
  /** Shown when there are no entries. */
  emptyMessage: string;
  /** Heading level for the month labels, so they fit the page outline. */
  monthHeading?: "h2" | "h3";
  /** Leave both out for a read-only list, as on a shared rig. */
  onEdit?: (entry: ListedEntry) => void;
  onDelete?: (entry: ListedEntry) => void;
}

/** Plain-language line describing what changed, when an entry records one. */
function changeLine(entry: VehicleEvent): string | null {
  if (entry.type === "part_installed") {
    return entry.before ? `Replaced ${entry.before}` : null;
  }
  if (entry.type !== "spec_changed") return null;
  if (entry.before && entry.after) {
    return `From “${entry.before}” to “${entry.after}”`;
  }
  if (entry.after) return `Set to “${entry.after}”`;
  if (entry.before) return `Was “${entry.before}”`;
  return null;
}

/** Splits a newest-first list into runs that share a calendar month. */
function groupByMonth(entries: ListedEntry[]) {
  const groups: { key: string; label: string; entries: ListedEntry[] }[] = [];
  for (const entry of entries) {
    const key = monthKey(entry.occurredAt);
    const last = groups.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else {
      groups.push({
        key,
        label: formatMonth(entry.occurredAt),
        entries: [entry],
      });
    }
  }
  return groups;
}

/**
 * Dated history as a compact log, grouped by month: the day, what happened
 * and which rig, one entry to a line where it fits. Used on a rig and across
 * all rigs.
 */
export function HistoryList({
  entries,
  emptyMessage,
  monthHeading: MonthHeading = "h3",
  onEdit,
  onDelete,
}: HistoryListProps) {
  if (entries.length === 0) {
    return <p className="text-fg-muted">{emptyMessage}</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {groupByMonth(entries).map((group) => (
        <section key={group.key} aria-label={group.label}>
          <MonthHeading className="border-b border-border-strong pb-1 text-xs font-semibold text-fg-muted">
            {group.label}
          </MonthHeading>
          <ol className="flex flex-col">
            {group.entries.map((entry) => {
              const EntryIcon = eventTypeIcons[entry.type];
              const change = changeLine(entry);
              return (
                <li
                  key={entry.id}
                  className="flex items-start gap-2.5 border-b border-border py-2 text-sm"
                >
                  <time
                    dateTime={entry.occurredAt}
                    title={formatDate(entry.occurredAt)}
                    className="w-12 shrink-0 pt-px text-fg-muted tabular-nums"
                  >
                    {formatMonthDay(entry.occurredAt)}
                  </time>
                  <EntryIcon
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-fg-muted"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="break-words">
                      <span className="sr-only">
                        {eventTypeLabels[entry.type]}:{" "}
                      </span>
                      <span className="font-semibold">{entry.summary}</span>
                      {change ? (
                        <span className="text-fg-muted">. {change}</span>
                      ) : null}
                    </p>
                    {entry.detail ? (
                      <p className="break-words whitespace-pre-wrap text-fg-muted">
                        {entry.detail}
                      </p>
                    ) : null}
                    {entry.vehicleName ||
                    entry.editedAt ||
                    entry.source === "chat" ? (
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                        {entry.vehicleName ? (
                          <Link
                            href={
                              entry.vehicleId === GEAR_HISTORY_ID
                                ? "/gear"
                                : `/garage/${entry.vehicleId}`
                            }
                            className="font-medium text-secondary underline-offset-2 hover:underline"
                          >
                            {entry.vehicleName}
                          </Link>
                        ) : null}
                        {entry.editedAt ? <span>Edited</span> : null}
                        {entry.source === "chat" ? (
                          <span>From chat</span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  {onEdit && onDelete && isEntryEditable(entry) ? (
                    <div className="-my-1 flex shrink-0 items-start">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-8 px-0 text-fg-muted hover:text-fg"
                        aria-label={`Edit entry: ${entry.summary}`}
                        onClick={() => {
                          onEdit(entry);
                        }}
                      >
                        <IconPencil aria-hidden className="size-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-8 px-0 text-danger-text hover:bg-danger-text/10"
                        aria-label={`Delete entry: ${entry.summary}`}
                        onClick={() => {
                          onDelete(entry);
                        }}
                      >
                        <IconTrash aria-hidden className="size-4" />
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
