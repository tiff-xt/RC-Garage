"use client";

import {
  selectHistory,
  selectLatestEvent,
  selectProfile,
  selectVehicles,
} from "@rc-garage/core";
import {
  Button,
  Dialog,
  DisplayHeading,
  LogoMark,
  TextField,
} from "@rc-garage/ui";
import { IconPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { addSampleRig } from "@/lib/sample";
import { useCovers } from "@/lib/use-covers";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeLabels } from "@/lib/vehicle-types";
import { FeedbackPrompt } from "./feedback-prompt";
import { GarageLoading } from "./garage-states";
import { RigFormFields } from "./rig-form";
import { VehicleCard } from "./vehicle-card";

/** First-run view: explains the payoff and offers two ways to start. */
function EmptyGarage({
  ownerId,
  onAdd,
}: {
  ownerId: string;
  onAdd: () => void;
}) {
  const router = useRouter();
  const [isAdding, setIsAdding] = useState(false);

  async function handleSample() {
    setIsAdding(true);
    const id = await addSampleRig(garageService(), ownerId);
    track("Sample Rig Added");
    router.push(`/garage/${id}`);
  }

  return (
    <div className="relative overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div aria-hidden className="hazard h-2" />
      <LogoMark
        aria-hidden
        className="pointer-events-none absolute -right-10 -bottom-12 h-64 w-80 opacity-[0.07] grayscale"
      />
      <div className="relative flex flex-col items-start gap-5 p-8 sm:p-12">
        <h2 className="font-display text-5xl leading-none font-bold tracking-wide uppercase italic sm:text-6xl">
          Park your first rig
        </h2>
        <p className="max-w-prose text-lg text-fg-muted">
          Add a rig, then log what you change on it. Next season, when you
          wonder which ESC is in which truck or when you last rebuilt the diffs,
          the answer is here with a date on it.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add your first rig
          </Button>
          <Button
            variant="secondary"
            size="lg"
            aria-disabled={isAdding}
            onClick={() => {
              if (!isAdding) void handleSample();
            }}
          >
            {isAdding ? "Adding…" : "Try a sample rig"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function GarageScreen() {
  const garage = useGarage();
  const covers = useCovers(garage?.mode === "account");
  const [query, setQuery] = useState("");
  // Adding a rig happens in a dialog over the garage, so the list stays in
  // view. The /garage/new page still exists for direct links.
  const [adding, setAdding] = useState(false);
  const openAdd = (from: "garage" | "empty garage" = "garage") => {
    track("Add Rig Opened", { from });
    setAdding(true);
  };

  if (!garage) return <GarageLoading />;

  const vehicles = selectVehicles(garage.data, garage.ownerId);
  const entryCount = selectHistory(garage.data, garage.ownerId).length;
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
          {vehicles.length > 0 ? (
            <p className="text-fg-muted">
              {vehicles.length === 1 ? "1 rig" : `${vehicles.length} rigs`}
              {", "}
              {entryCount === 1
                ? "1 entry in the log"
                : `${entryCount} entries in the log`}
            </p>
          ) : null}
        </div>
        {vehicles.length > 0 ? (
          <Button
            onClick={() => {
              openAdd();
            }}
          >
            <IconPlus aria-hidden className="size-5" />
            Add rig
          </Button>
        ) : null}
      </div>

      <FeedbackPrompt entryCount={entryCount} />

      {vehicles.length === 0 ? (
        <EmptyGarage
          ownerId={garage.ownerId}
          onAdd={() => {
            openAdd("empty garage");
          }}
        />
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
                    coverUrl={covers.get(vehicle.id)}
                    latestEvent={selectLatestEvent(garage.data, vehicle.id)}
                    partCount={
                      selectProfile(garage.data, vehicle.id)?.components
                        .length ?? 0
                    }
                  />
                </li>
              ))}
              {needle ? null : (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      openAdd();
                    }}
                    className="flex h-full min-h-52 w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line text-lg font-semibold text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                  >
                    <IconPlus aria-hidden className="size-8" />
                    Park another rig
                  </button>
                </li>
              )}
            </ul>
          )}
        </>
      )}

      <Dialog
        open={adding}
        onClose={() => {
          setAdding(false);
        }}
        title="Add rig"
      >
        <RigFormFields
          vehicle={null}
          ownerId={garage.ownerId}
          onCancel={() => {
            setAdding(false);
          }}
        />
      </Dialog>
    </div>
  );
}
