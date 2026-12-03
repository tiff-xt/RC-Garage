"use client";

import { partLabel, selectVehicles, type Item } from "@rc-fleets/core";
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

  if (!garage) return <GarageLoading />;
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
          What you own that is not on a rig right now.
        </p>
      </div>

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
        title={deleting ? `Delete ${partLabel(deleting)}?` : "Delete spare?"}
      >
        <p>
          This takes it out of the parts bin for good, for a part you sold or
          threw out. The history on any rig it came off stays.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="danger"
            onClick={() => {
              if (!deleting) return;
              const label = partLabel(deleting);
              void garageService()
                .deleteItem(deleting.id)
                .then(() => {
                  done(`Deleted ${label} from the parts bin.`);
                });
            }}
          >
            Delete spare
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
