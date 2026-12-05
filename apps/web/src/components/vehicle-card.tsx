import type { GarageRow } from "@rc-fleets/core";
import { Badge, Button, cn } from "@rc-fleets/ui";
import { IconCheck, IconFlag } from "@tabler/icons-react";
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
  /**
   * Given while rigs are being picked for a bulk action: the card then
   * ticks and unticks itself when pressed, and does not open the rig.
   */
  selection?: { selected: boolean; onToggle: (vehicleId: string) => void };
  /**
   * Opens the run form for this rig without leaving the garage. Logging a
   * run is the thing done most often, so it is one tap from the list.
   */
  onLogRun?: ((vehicleId: string) => void) | undefined;
}

/**
 * One rig on the garage page. A sold rig is still a full record that can be
 * opened and edited, but it is drawn flatter and quieter so the rigs still
 * in the garage stand out. Kept short so a dozen rigs fit on one screen.
 *
 * Memoised: typing in the search box re-filters the list, and cards whose
 * rig has not changed are not drawn again.
 */
export const VehicleCard = memo(function VehicleCard({
  row,
  coverUrl,
  selection,
  onLogRun,
}: VehicleCardProps) {
  const { vehicle, latestEvent, partCount, sold } = row;
  const when = row.lastRunAt ?? latestEvent?.occurredAt;
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  return (
    // The whole card is clickable through the stretched link in the heading,
    // while screen readers still get a single, clearly named link.
    <article
      className={cn(
        "group relative flex h-full flex-col gap-1 overflow-hidden rounded-card border p-4 transition-colors focus-within:border-line hover:border-line",
        sold
          ? "border-dashed border-border-strong bg-transparent"
          : "border-border bg-surface",
        selection?.selected && "border-secondary ring-1 ring-secondary",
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
            "-mx-4 -mt-4 mb-2 h-28 w-[calc(100%+2rem)] max-w-none bg-surface-raised object-cover",
            sold && "opacity-60 grayscale",
          )}
        />
      ) : null}
      {selection ? (
        // Shows the tick. The card-wide button in the heading does the work.
        <span
          aria-hidden
          className={cn(
            "absolute top-2.5 right-2.5 z-10 flex size-6 items-center justify-center rounded-md border-2",
            selection.selected
              ? "border-secondary bg-secondary text-on-secondary"
              : "border-border-strong bg-surface",
          )}
        >
          {selection.selected ? <IconCheck className="size-4" /> : null}
        </span>
      ) : sold ? null : (
        // Above the card-wide link, so the star can be pressed on its own.
        <FavoriteButton
          vehicleId={vehicle.id}
          vehicleName={vehicle.name}
          favorite={row.favorite}
          className="absolute top-1.5 right-1.5 z-10 bg-surface/85 backdrop-blur-sm"
        />
      )}
      <h2
        className={cn(
          "pr-9 font-display text-2xl leading-tight font-bold tracking-wide break-words uppercase italic",
          sold && "text-fg-muted",
        )}
      >
        {selection ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={selection.selected}
            onClick={() => {
              selection.onToggle(vehicle.id);
            }}
            className="rounded-control text-left font-[inherit] tracking-[inherit] uppercase italic after:absolute after:inset-0 after:rounded-card"
          >
            {vehicle.name}
          </button>
        ) : (
          <Link
            href={`/garage/${vehicle.id}`}
            className="rounded-control after:absolute after:inset-0 after:rounded-card"
          >
            {vehicle.name}
          </Link>
        )}
      </h2>
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-fg-muted">
        <TypeIcon aria-hidden className="size-4 shrink-0" />
        {makeModel || vehicleTypeLabels[vehicle.type]}
        {sold ? <Badge>Sold</Badge> : null}
      </p>
      {row.dueCount > 0 || row.openTodoCount > 0 ? (
        <p className="flex flex-wrap gap-1.5 pt-1">
          {row.dueCount > 0 ? (
            <Badge className="bg-brand text-on-brand">
              {row.dueCount === 1 ? "1 job due" : `${row.dueCount} jobs due`}
            </Badge>
          ) : null}
          {row.openTodoCount > 0 ? (
            <Badge>
              {row.openTodoCount === 1
                ? "1 to-do"
                : `${row.openTodoCount} to-dos`}
            </Badge>
          ) : null}
        </p>
      ) : null}
      {/* On a narrow card the Run button drops below the figures rather
          than squeezing the date. */}
      <div className="mt-auto flex flex-wrap items-end gap-x-3 gap-y-2 border-t border-border pt-2">
        <dl className="flex min-w-[12.5rem] flex-1 justify-between gap-3 text-sm [&_dd]:font-semibold [&_dd]:tabular-nums [&_dd]:whitespace-nowrap [&_dt]:text-xs [&_dt]:text-fg-muted">
          <div>
            <dt>Packs</dt>
            <dd>{row.packs}</dd>
          </div>
          <div>
            <dt>Parts</dt>
            <dd>{partCount}</dd>
          </div>
          {vehicle.soldOn ? (
            <div>
              <dt>Sold</dt>
              <dd>
                <time dateTime={vehicle.soldOn}>
                  {formatDay(vehicle.soldOn)}
                </time>
              </dd>
            </div>
          ) : (
            <div>
              <dt>{row.lastRunAt ? "Last run" : "Last change"}</dt>
              <dd>
                {when ? (
                  <time dateTime={when}>{formatDate(when)}</time>
                ) : (
                  "None yet"
                )}
              </dd>
            </div>
          )}
        </dl>
        {onLogRun && !sold && !selection ? (
          // Above the card-wide link, so it can be pressed on its own.
          <Button
            size="sm"
            variant="secondary"
            className="relative z-10 ml-auto shrink-0"
            aria-label={`Log a run on ${vehicle.name}`}
            onClick={() => {
              onLogRun(vehicle.id);
            }}
          >
            <IconFlag aria-hidden className="size-4" />
            Run
          </Button>
        ) : null}
      </div>
    </article>
  );
});
