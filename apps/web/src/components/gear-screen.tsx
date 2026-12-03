"use client";

import {
  partLabel,
  selectBatteries,
  selectVehicles,
  type Item,
} from "@rc-fleets/core";
import {
  Button,
  Card,
  Dialog,
  DisplayHeading,
  SectionHeading,
} from "@rc-fleets/ui";
import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import type { FormStatusState } from "@/lib/forms";
import { garageService, useGarage } from "@/lib/use-garage";
import { BatteryForm, BatteryRow } from "./batteries";
import { FormStatus } from "./form-status";
import { GarageLoading } from "./garage-states";
import { AddSpareForm, FitSpareDialog, SpareRow } from "./spares";

/**
 * Gear that is not on a rig right now. It belongs to the person, so it
 * outlives any one rig.
 */
export function GearScreen() {
  const garage = useGarage();
  const [adding, setAdding] = useState(false);
  const [fitting, setFitting] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  // The battery being edited, "new" while adding one, or null when closed.
  const [battery, setBattery] = useState<Item | "new" | null>(null);
  const [batteryStatus, setBatteryStatus] = useState<FormStatusState | null>(
    null,
  );

  if (!garage) return <GarageLoading />;
  const batteries = selectBatteries(garage.data.items, garage.ownerId);
  const batteryDone = (message: string) => {
    setBattery(null);
    setDeleting(null);
    setBatteryStatus({ tone: "success", message });
  };
  const spares = garage.data.items
    .filter((item) => item.kind === "spare")
    .sort(
      (a, b) =>
        (a.slot ?? "").localeCompare(b.slot ?? "") ||
        a.name.localeCompare(b.name),
    );
  const vehicles = selectVehicles(garage.data, garage.ownerId);
  const done = (message: string) => {
    setAdding(false);
    setFitting(null);
    setDeleting(null);
    setStatus({ tone: "success", message });
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <DisplayHeading>Gear</DisplayHeading>
        <p className="max-w-prose text-fg-muted">
          What you own that does not belong to one rig: battery packs, and parts
          waiting for a home.
        </p>
      </div>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading>Batteries</SectionHeading>
          <Button
            variant="secondary"
            onClick={() => {
              setBattery("new");
            }}
          >
            <IconPlus aria-hidden className="size-5" />
            Add a battery
          </Button>
        </div>
        {batteries.length === 0 ? (
          <p className="max-w-prose text-fg-muted">
            No batteries yet. Add your packs to keep count of their cycles. When
            you log a run you can tick the packs you used, and each one gains a
            cycle.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {batteries.map((item) => (
              <BatteryRow
                key={item.id}
                battery={item}
                onEdit={() => {
                  setBattery(item);
                }}
                onCycled={(message) => {
                  setBatteryStatus({ tone: "success", message });
                }}
              />
            ))}
          </ul>
        )}
        <FormStatus status={batteryStatus} />
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading>Parts bin</SectionHeading>
          <Button
            variant="secondary"
            onClick={() => {
              setAdding(true);
            }}
          >
            <IconPlus aria-hidden className="size-5" />
            Add a spare
          </Button>
        </div>
        {spares.length === 0 ? (
          <p className="max-w-prose text-fg-muted">
            Empty. When you take a part off a rig, choose to keep it and it
            lands here, ready to fit to another rig with its story intact. You
            can also add spares you bought ahead.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {spares.map((spare) => (
              <SpareRow
                key={spare.id}
                spare={spare}
                onFit={() => {
                  setFitting(spare);
                }}
                onDelete={() => {
                  setDeleting(spare);
                }}
              />
            ))}
          </ul>
        )}
        <FormStatus status={status} />
      </Card>

      <Dialog
        open={adding}
        onClose={() => {
          setAdding(false);
        }}
        title="Add a spare"
      >
        <AddSpareForm ownerId={garage.ownerId} onDone={done} />
      </Dialog>
      <Dialog
        open={battery !== null && deleting === null}
        onClose={() => {
          setBattery(null);
        }}
        title={
          battery === "new" || battery === null
            ? "Add a battery"
            : `Edit ${battery.name}`
        }
      >
        <BatteryForm
          key={battery === "new" || battery === null ? "new" : battery.id}
          ownerId={garage.ownerId}
          battery={battery === "new" || battery === null ? undefined : battery}
          onDone={batteryDone}
          onDelete={() => {
            if (battery !== "new") setDeleting(battery);
          }}
        />
      </Dialog>
      <FitSpareDialog
        spare={fitting}
        vehicles={vehicles}
        onClose={() => {
          setFitting(null);
        }}
        onDone={done}
      />
      <Dialog
        open={deleting !== null}
        onClose={() => {
          setDeleting(null);
        }}
        title={deleting ? `Delete ${partLabel(deleting)}?` : "Delete?"}
      >
        {deleting?.kind === "battery" ? (
          <p>
            This deletes the battery and its cycle count for good. To keep it as
            a record instead, edit it and mark it as retired.
          </p>
        ) : (
          <p>
            This takes it out of the parts bin for good, for a part you sold or
            threw out. The history on any rig it came off stays.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="danger"
            onClick={() => {
              if (!deleting) return;
              const label = partLabel(deleting);
              const isBattery = deleting.kind === "battery";
              void garageService()
                .deleteItem(deleting.id)
                .then(() => {
                  if (isBattery) batteryDone(`Deleted ${label}.`);
                  else done(`Deleted ${label} from the parts bin.`);
                });
            }}
          >
            {deleting?.kind === "battery" ? "Delete battery" : "Delete spare"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setDeleting(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
