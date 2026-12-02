import { isEntryEditable, type VehicleEvent } from "@rc-garage/core";
import { Badge, Button } from "@rc-garage/ui";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { eventTypeIcons, eventTypeLabels } from "@/lib/vehicle-types";

export type ListedEntry = VehicleEvent & { vehicleName?: string };

export interface HistoryListProps {
  entries: ListedEntry[];
  /** Shown when there are no entries. */
  emptyMessage: string;
  onEdit: (entry: ListedEntry) => void;
  onDelete: (entry: ListedEntry) => void;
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

/** Dated history entries, newest first. Used on a rig and across all rigs. */
export function HistoryList({
  entries,
  emptyMessage,
  onEdit,
  onDelete,
}: HistoryListProps) {
  if (entries.length === 0) {
    return <p className="text-fg-muted">{emptyMessage}</p>;
  }

  return (
    <ol className="flex flex-col">
      {entries.map((entry) => {
        const EntryIcon = eventTypeIcons[entry.type];
        const change = changeLine(entry);
        return (
          <li
            key={entry.id}
            className="flex gap-4 border-b border-border py-4 first:pt-0 last:border-b-0 last:pb-0"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
              <EntryIcon aria-hidden className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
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
                    href={`/garage/${entry.vehicleId}`}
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
            {isEntryEditable(entry) ? (
              <div className="flex shrink-0 items-start">
                <Button
                  variant="ghost"
                  className="w-11 px-0"
                  aria-label={`Edit entry: ${entry.summary}`}
                  onClick={() => {
                    onEdit(entry);
                  }}
                >
                  <IconPencil aria-hidden className="size-5" />
                </Button>
                <Button
                  variant="ghost"
                  className="w-11 px-0"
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
  );
}
