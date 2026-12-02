"use client";

import {
  GUEST_OWNER_ID,
  selectLatestEvent,
  selectProfile,
  selectVehicles,
} from "@rc-garage/core";
import {
  Button,
  buttonStyles,
  Card,
  DisplayHeading,
  TextField,
} from "@rc-garage/ui";
import { IconPlus } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addSampleRig } from "@/lib/sample";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeLabels } from "@/lib/vehicle-types";
import { GarageLoading } from "./garage-states";
import { VehicleCard } from "./vehicle-card";

/** First-run view: explains the payoff and offers two ways to start. */
function EmptyGarage() {
  const router = useRouter();
  const [isAdding, setIsAdding] = useState(false);

  async function handleSample() {
    setIsAdding(true);
    const id = await addSampleRig(garageService());
    router.push(`/garage/${id}`);
  }

  return (
    <Card className="flex flex-col items-start gap-5 p-8">
      <h2 className="font-display text-3xl leading-none font-bold tracking-wide uppercase italic">
        Park your first rig
      </h2>
      <p className="max-w-prose text-fg-muted">
        Add a rig, then log what you change on it. Next season, when you wonder
        which ESC is in which truck or when you last rebuilt the diffs, the
        answer is here with a date on it.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/garage/new" className={buttonStyles()}>
          <IconPlus aria-hidden className="size-5" />
          Add your first rig
        </Link>
        <Button
          variant="secondary"
          aria-disabled={isAdding}
          onClick={() => {
            if (!isAdding) void handleSample();
          }}
        >
          {isAdding ? "Adding…" : "Try a sample rig"}
        </Button>
      </div>
    </Card>
  );
}

export function GarageScreen() {
  const garage = useGarage();
  const [query, setQuery] = useState("");

  if (!garage) return <GarageLoading />;

  const vehicles = selectVehicles(garage.data, GUEST_OWNER_ID);
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? vehicles.filter((vehicle) =>
        [
          vehicle.name,
          vehicle.make,
          vehicle.model,
          vehicleTypeLabels[vehicle.type],
        ].some((value) => value?.toLowerCase().includes(needle)),
      )
    : vehicles;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <DisplayHeading>Garage</DisplayHeading>
          <p className="text-fg-muted">
            {vehicles.length === 1 ? "1 rig" : `${vehicles.length} rigs`}
          </p>
        </div>
        {vehicles.length > 0 ? (
          <Link href="/garage/new" className={buttonStyles()}>
            <IconPlus aria-hidden className="size-5" />
            Add rig
          </Link>
        ) : null}
      </div>

      {vehicles.length === 0 ? (
        <EmptyGarage />
      ) : (
        <>
          {vehicles.length > 3 ? (
            <TextField
              label="Search rigs"
              type="search"
              name="q"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              className="max-w-md"
            />
          ) : null}
          <p role="status" className="sr-only">
            {needle ? `${visible.length} of ${vehicles.length} rigs shown` : ""}
          </p>
          {visible.length === 0 ? (
            <p className="text-fg-muted">
              No rigs match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((vehicle) => (
                <li key={vehicle.id}>
                  <VehicleCard
                    vehicle={vehicle}
                    latestEvent={selectLatestEvent(garage.data, vehicle.id)}
                    partCount={
                      selectProfile(garage.data, vehicle.id)?.components
                        .length ?? 0
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
