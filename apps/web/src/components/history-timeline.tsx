import type { VehicleEvent } from "@rc-garage/core";
import { Badge } from "@rc-garage/ui";
import { formatDate } from "@/lib/format";
import { eventTypeIcons, eventTypeLabels } from "@/lib/vehicle-types";

export function HistoryTimeline({ events }: { events: VehicleEvent[] }) {
  if (events.length === 0) {
    return <p className="text-fg-muted">No history yet.</p>;
  }

  return (
    <ol className="flex flex-col">
      {events.map((event) => {
        const EventIcon = eventTypeIcons[event.type];
        return (
          <li
            key={event.id}
            className="flex gap-4 border-b border-border py-4 first:pt-0 last:border-b-0 last:pb-0"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised">
              <EventIcon aria-hidden className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">{event.summary}</p>
              {event.before ? (
                <p className="text-[0.9375rem] text-fg-muted">
                  Replaced {event.before}
                </p>
              ) : null}
              {event.detail ? (
                <p className="text-[0.9375rem]">{event.detail}</p>
              ) : null}
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                <time dateTime={event.occurredAt}>
                  {formatDate(event.occurredAt)}
                </time>
                <span>{eventTypeLabels[event.type]}</span>
                {event.source === "chat" ? (
                  <Badge tone="info">Logged from chat</Badge>
                ) : null}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
