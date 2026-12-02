import type { Vehicle, VehicleEvent } from "@rc-garage/core";
import { Badge } from "@rc-garage/ui";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";

export interface VehicleCardProps {
  vehicle: Vehicle;
  /** Most recent history entry, if any. */
  latestEvent: VehicleEvent | undefined;
  /** Number of parts currently fitted. */
  partCount: number;
  /** Link to the rig's cover photo, if it has one. */
  coverUrl?: string | undefined;
}

export function VehicleCard({
  vehicle,
  latestEvent,
  partCount,
  coverUrl,
}: VehicleCardProps) {
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  return (
    // The whole card is clickable through the stretched link in the heading,
    // while screen readers still get a single, clearly named link.
    <article className="group relative flex h-full min-h-52 flex-col gap-2 overflow-hidden rounded-card border border-border bg-surface p-6 shadow-card transition-[transform,border-color] duration-200 focus-within:border-line hover:-translate-y-1 hover:border-line">
      {coverUrl ? (
        // The rig's own photo across the top of the card. It is decoration
        // here: the heading below already names the rig. A plain <img>
        // because the link is private and short-lived, so it cannot go
        // through an image optimiser.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="-mx-6 -mt-6 mb-2 h-40 w-[calc(100%+3rem)] max-w-none bg-surface-raised object-cover"
        />
      ) : (
        // Large type icon as a quiet watermark; it slides in a little on hover.
        <TypeIcon
          aria-hidden
          stroke={1}
          className="pointer-events-none absolute right-3 -bottom-3 size-36 text-fg opacity-[0.06] transition-transform duration-300 group-hover:-translate-x-2"
        />
      )}
      <p className="flex items-center gap-2 text-sm font-semibold text-fg-muted">
        <TypeIcon aria-hidden className="size-5" />
        {vehicleTypeLabels[vehicle.type]}
        {vehicle.soldOn ? <Badge>Sold</Badge> : null}
      </p>
      <h2 className="font-display text-4xl leading-none font-bold tracking-wide break-words uppercase italic">
        <Link
          href={`/garage/${vehicle.id}`}
          className="rounded-control after:absolute after:inset-0 after:rounded-card"
        >
          {vehicle.name}
        </Link>
      </h2>
      {makeModel ? <p className="text-[0.9375rem]">{makeModel}</p> : null}
      <dl className="mt-auto flex gap-8 pt-4 text-[0.9375rem]">
        <div>
          <dt className="text-sm text-fg-muted">Parts fitted</dt>
          <dd className="font-semibold">{partCount}</dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">Last change</dt>
          <dd className="font-semibold">
            {latestEvent ? (
              <time dateTime={latestEvent.occurredAt}>
                {formatDate(latestEvent.occurredAt)}
              </time>
            ) : (
              "None yet"
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
