import type { GarageRow } from "@rc-fleets/core";
import { Badge, cn } from "@rc-fleets/ui";
import Link from "next/link";
import { memo } from "react";
import { formatDate, formatDay } from "@/lib/dates";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";
import { FavoriteButton } from "./favorite-button";

export interface VehicleCardProps {
  /** The rig with its part count and latest entry already worked out. */
  row: GarageRow;
  /** Link to the rig's cover photo, if it has one. */
  coverUrl?: string | undefined;
}

/**
 * One rig on the garage page. A sold rig is still a full record that can be
 * opened and edited, but it is drawn flatter and quieter so the rigs still
 * in the garage stand out.
 *
 * Memoised: typing in the search box re-filters the list, and cards whose
 * rig has not changed are not drawn again.
 */
export const VehicleCard = memo(function VehicleCard({
  row,
  coverUrl,
}: VehicleCardProps) {
  const { vehicle, latestEvent, partCount, sold } = row;
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  return (
    // The whole card is clickable through the stretched link in the heading,
    // while screen readers still get a single, clearly named link.
    <article
      className={cn(
        "group relative flex h-full min-h-52 flex-col gap-2 overflow-hidden rounded-card border p-6 transition-[transform,border-color] duration-200 focus-within:border-line hover:border-line",
        sold
          ? "border-dashed border-border-strong bg-transparent"
          : "border-border bg-surface shadow-card hover:-translate-y-1",
      )}
    >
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
          className={cn(
            "-mx-6 -mt-6 mb-2 h-40 w-[calc(100%+3rem)] max-w-none bg-surface-raised object-cover",
            sold && "opacity-60 grayscale",
          )}
        />
      ) : (
        // Large type icon as a quiet watermark; it slides in a little on hover.
        <TypeIcon
          aria-hidden
          stroke={1}
          className="pointer-events-none absolute right-3 -bottom-3 size-36 text-fg opacity-[0.06] transition-transform duration-300 group-hover:-translate-x-2"
        />
      )}
      {sold ? null : (
        // Above the card-wide link, so the star can be pressed on its own.
        <FavoriteButton
          vehicleId={vehicle.id}
          vehicleName={vehicle.name}
          favorite={row.favorite}
          className="absolute top-3 right-3 z-10 bg-surface/85 backdrop-blur-sm"
        />
      )}
      <p className="flex items-center gap-2 pr-10 text-sm font-semibold text-fg-muted">
        <TypeIcon aria-hidden className="size-5" />
        {vehicleTypeLabels[vehicle.type]}
        {sold ? <Badge>Sold</Badge> : null}
        {row.dueCount > 0 ? (
          <Badge className="bg-brand text-on-brand">
            {row.dueCount === 1 ? "1 job due" : `${row.dueCount} jobs due`}
          </Badge>
        ) : null}
      </p>
      <h2
        className={cn(
          "font-display text-4xl leading-none font-bold tracking-wide break-words uppercase italic",
          sold && "text-fg-muted",
        )}
      >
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
        {row.openTodoCount > 0 ? (
          <div>
            <dt className="text-sm text-fg-muted">To do</dt>
            <dd className="font-semibold">{row.openTodoCount}</dd>
          </div>
        ) : null}
        {vehicle.soldOn ? (
          <div>
            <dt className="text-sm text-fg-muted">Sold</dt>
            <dd className="font-semibold">
              <time dateTime={vehicle.soldOn}>{formatDay(vehicle.soldOn)}</time>
            </dd>
          </div>
        ) : (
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
        )}
      </dl>
    </article>
  );
});
