import { buttonStyles, DisplayHeading } from "@rc-garage/ui";
import { IconPlus } from "@tabler/icons-react";
import Link from "next/link";
import { VehicleCard } from "@/components/vehicle-card";
import { garage, getCurrentOwnerId } from "@/lib/garage";

// Garage data changes per request, so this page is never prerendered.
export const dynamic = "force-dynamic";

export default async function GaragePage() {
  const vehicles = await garage.listVehicles(getCurrentOwnerId());
  const cards = await Promise.all(
    vehicles.map(async (vehicle) => ({
      vehicle,
      latestEvent: (await garage.getHistory(vehicle.id))[0],
    })),
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <DisplayHeading>Garage</DisplayHeading>
          <p className="text-fg-muted">
            {vehicles.length === 1 ? "1 rig" : `${vehicles.length} rigs`}
          </p>
        </div>
        <Link href="/rigs/new" className={buttonStyles()}>
          <IconPlus aria-hidden className="size-5" />
          Add rig
        </Link>
      </div>

      {cards.length === 0 ? (
        <p className="rounded-card border border-border bg-surface p-8 text-center text-fg-muted">
          Your garage is empty. Add your first rig to start its history.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ vehicle, latestEvent }) => (
            <li key={vehicle.id}>
              <VehicleCard vehicle={vehicle} latestEvent={latestEvent} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
