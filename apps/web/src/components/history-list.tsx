import {
  GEAR_HISTORY_ID,
  isEntryEditable,
  type VehicleEvent,
} from "@rc-fleets/core";
import { Badge, Button } from "@rc-fleets/ui";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { formatDate, formatMonth, monthKey } from "@/lib/dates";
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
 * Dated history as a timeline, grouped by month. A rail joins the entries
 * within a month so the order reads at a glance. Used on a rig and across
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
    <div className="flex flex-col gap-8">
      {groupByMonth(entries).map((group) => (
        <section key={group.key} aria-label={group.label}>
          <MonthHeading className="mb-4 text-sm font-semibold text-fg-muted">
            {group.label}
          </MonthHeading>
          <ol className="flex flex-col">
            {group.entries.map((entry, index) => {
              const EntryIcon = eventTypeIcons[entry.type];
              const change = changeLine(entry);
              const isLast = index === group.entries.length - 1;
              return (
                <li
                  key={entry.id}
                  className="relative flex gap-4 pb-6 last:pb-0"
                >
                  {isLast ? null : (
                    <span
                      aria-hidden
                      className="absolute top-10 bottom-0 left-5 w-px bg-line"
                    />
                  )}
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised">
                    <EntryIcon aria-hidden className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1.5">
                    <p className="font-semibold break-words">{entry.summary}</p>
                    {change ? (
                      <p className="text-[0.9375rem] break-words text-fg-muted">
                        {change}
                      </p>
                    ) : null}
                    {entry.detail ? (
                      <p className="text-[0.9375rem] break-words whitespace-pre-wrap">
                        {entry.detail}
                      </p>
                    ) : null}
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                      <time dateTime={entry.occurredAt}>
                        {formatDate(entry.occurredAt)}
                      </time>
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
                      <span>{eventTypeLabels[entry.type]}</span>
                      {entry.editedAt ? <Badge>Edited</Badge> : null}
                      {entry.source === "chat" ? (
                        <Badge tone="info">Logged from chat</Badge>
                      ) : null}
                    </p>
                  </div>
                  {onEdit && onDelete && isEntryEditable(entry) ? (
                    <div className="flex shrink-0 items-start">
                      <Button
                        variant="ghost"
                        className="w-11 rounded-full px-0 text-fg-muted hover:text-fg"
                        aria-label={`Edit entry: ${entry.summary}`}
                        onClick={() => {
                          onEdit(entry);
                        }}
                      >
                        <IconPencil aria-hidden className="size-5" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                        aria-label={`Delete entry: ${entry.summary}`}
                        onClick={() => {
                          onDelete(entry);
                        }}
                      >
                        <IconTrash aria-hidden className="size-5" />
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
