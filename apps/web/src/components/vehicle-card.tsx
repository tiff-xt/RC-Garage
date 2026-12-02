import type { Vehicle, VehicleEvent } from "@rc-garage/core";
import { Badge, Card } from "@rc-garage/ui";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

export interface VehicleCardProps {
  vehicle: Vehicle;
  /** Most recent history entry, if any. */
  latestEvent: VehicleEvent | undefined;
}

export function VehicleCard({ vehicle, latestEvent }: VehicleCardProps) {
  const TypeIcon = vehicleTypeIcons[vehicle.type];

  return (
    // The whole card is clickable through the stretched link in the heading,
    // while screen readers still get a single, clearly named link.
    <Card className="relative flex h-full flex-col gap-4 focus-within:border-border-strong hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl leading-none font-bold tracking-wide uppercase italic">
          <Link
            href={`/rigs/${vehicle.id}`}
            className="rounded-control after:absolute after:inset-0 after:rounded-card"
          >
            {vehicle.name}
          </Link>
        </h2>
        <Badge className="gap-1.5">
          <TypeIcon aria-hidden className="size-4" />
          {vehicleTypeLabels[vehicle.type]}
        </Badge>
      </div>
      <p className="mt-auto text-[0.9375rem] text-fg-muted">
        {latestEvent ? (
          <>
            <time dateTime={latestEvent.occurredAt}>
              {formatDate(latestEvent.occurredAt)}
            </time>
            {" · "}
            {latestEvent.summary}
          </>
        ) : (
          "No history yet"
        )}
      </p>
    </Card>
  );
}
