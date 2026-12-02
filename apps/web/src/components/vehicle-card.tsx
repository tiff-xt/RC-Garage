import type { Vehicle, VehicleEvent } from "@rc-garage/core";
import { Badge, Card } from "@rc-garage/ui";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

export interface VehicleCardProps {
  vehicle: Vehicle;
  /** Most recent history entry, if any. */
  latestEvent: VehicleEvent | undefined;
  /** Number of parts currently fitted. */
  partCount: number;
}

export function VehicleCard({
  vehicle,
  latestEvent,
  partCount,
}: VehicleCardProps) {
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  return (
    // The whole card is clickable through the stretched link in the heading,
    // while screen readers still get a single, clearly named link.
    <Card className="relative flex h-full flex-col gap-3 focus-within:border-border-strong hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl leading-none font-bold tracking-wide break-words uppercase italic">
          <Link
            href={`/garage/${vehicle.id}`}
            className="rounded-control after:absolute after:inset-0 after:rounded-card"
          >
            {vehicle.name}
          </Link>
        </h2>
        <Badge className="shrink-0 gap-1.5">
          <TypeIcon aria-hidden className="size-4" />
          {vehicleTypeLabels[vehicle.type]}
        </Badge>
      </div>
      {makeModel ? <p className="text-[0.9375rem]">{makeModel}</p> : null}
      <p className="mt-auto text-[0.9375rem] text-fg-muted">
        {partCount === 1 ? "1 part logged" : `${partCount} parts logged`}
        {latestEvent ? (
          <>
            {" · Last change "}
            <time dateTime={latestEvent.occurredAt}>
              {formatDate(latestEvent.occurredAt)}
            </time>
          </>
        ) : null}
      </p>
    </Card>
  );
}
