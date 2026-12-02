"use client";

import { selectProfile } from "@rc-garage/core";
import {
  Badge,
  Button,
  buttonStyles,
  Card,
  Dialog,
  DisplayHeading,
  SectionHeading,
} from "@rc-garage/ui";
import { IconArrowLeft, IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/lib/dates";
import type { FormStatusState } from "@/lib/forms";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";
import { DeleteEntryDialog, EditEntryDialog } from "./entry-dialogs";
import { FormStatus } from "./form-status";
import { GarageLoading, RigNotFound } from "./garage-states";
import { HistoryList, type ListedEntry } from "./history-list";
import { AddEntryForm, InstallPartForm } from "./rig-forms";

const rowClass =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0";
const termClass = "text-sm font-semibold tracking-wide text-fg-muted uppercase";

export function RigScreen({ vehicleId }: { vehicleId: string }) {
  const garage = useGarage();
  const router = useRouter();
  const [editing, setEditing] = useState<ListedEntry | null>(null);
  const [deleting, setDeleting] = useState<ListedEntry | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [partsStatus, setPartsStatus] = useState<FormStatusState | null>(null);
  const [historyStatus, setHistoryStatus] = useState<FormStatusState | null>(
    null,
  );

  if (!garage) return <GarageLoading />;
  const profile = selectProfile(garage.data, vehicleId);
  if (!profile) return <RigNotFound />;

  const { vehicle, components, history } = profile;
  const TypeIcon = vehicleTypeIcons[vehicle.type];
  const specs = Object.entries(vehicle.specs);
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  async function handleRemovePart(componentId: string) {
    const event = await garageService().removePart({ vehicleId, componentId });
    setPartsStatus({ tone: "success", message: `Logged: ${event.summary}.` });
  }

  async function handleDeleteRig() {
    await garageService().deleteVehicle(vehicleId);
    router.push("/garage");
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link
          href="/garage"
          className="inline-flex min-h-11 items-center gap-1.5 self-start font-medium text-secondary hover:underline"
        >
          <IconArrowLeft aria-hidden className="size-5" />
          Garage
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <DisplayHeading className="break-words">
              {vehicle.name}
            </DisplayHeading>
            <Badge className="gap-1.5">
              <TypeIcon aria-hidden className="size-4" />
              {vehicleTypeLabels[vehicle.type]}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/garage/${vehicle.id}/edit`}
              className={buttonStyles({ variant: "secondary" })}
            >
              <IconPencil aria-hidden className="size-5" />
              Edit
            </Link>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmingDelete(true);
              }}
            >
              <IconTrash aria-hidden className="size-5" />
              Delete
            </Button>
          </div>
        </div>
        {makeModel ? <p className="font-medium">{makeModel}</p> : null}
        {vehicle.notes ? (
          <p className="max-w-prose whitespace-pre-wrap text-fg-muted">
            {vehicle.notes}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <SectionHeading>Current parts</SectionHeading>
          {components.length === 0 ? (
            <p className="text-fg-muted">
              No parts logged yet. Log an install below to start.
            </p>
          ) : (
            <ul className="flex flex-col">
              {components.map((component) => (
                <li key={component.id} className={rowClass}>
                  <div className="flex min-w-0 flex-col">
                    <span className={termClass}>{component.slot}</span>
                    <span className="font-semibold break-words">
                      {component.name}
                    </span>
                    <span className="text-sm text-fg-muted">
                      Since{" "}
                      <time dateTime={component.installedAt}>
                        {formatDate(component.installedAt)}
                      </time>
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    aria-label={`Remove ${component.name}`}
                    onClick={() => void handleRemovePart(component.id)}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <FormStatus status={partsStatus} />
        </Card>

        <Card className="flex flex-col gap-4">
          <SectionHeading>Specs</SectionHeading>
          {specs.length === 0 ? (
            <p className="text-fg-muted">
              No specs recorded. Use Edit to add some.
            </p>
          ) : (
            <dl className="flex flex-col">
              {specs.map(([label, value]) => (
                <div key={label} className={rowClass}>
                  <dt className={termClass}>{label}</dt>
                  <dd className="font-semibold break-words">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-5">
          <SectionHeading>Log a part install</SectionHeading>
          <InstallPartForm vehicleId={vehicle.id} />
        </Card>
        <Card className="flex flex-col gap-5">
          <SectionHeading>Add a log entry</SectionHeading>
          <AddEntryForm vehicleId={vehicle.id} />
        </Card>
      </div>

      <Card className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <SectionHeading>History</SectionHeading>
          <p className="text-sm text-fg-muted">
            {history.length === 1 ? "1 entry" : `${history.length} entries`},
            newest first
          </p>
        </div>
        <FormStatus status={historyStatus} />
        <HistoryList
          entries={history}
          emptyMessage="No history yet."
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      </Card>

      <EditEntryDialog
        entry={editing}
        onClose={() => {
          setEditing(null);
        }}
        onDone={(message) => {
          setEditing(null);
          setHistoryStatus({ tone: "success", message });
        }}
      />
      <DeleteEntryDialog
        entry={deleting}
        onClose={() => {
          setDeleting(null);
        }}
        onDone={(message) => {
          setDeleting(null);
          setHistoryStatus({ tone: "success", message });
        }}
      />
      <Dialog
        open={confirmingDelete}
        onClose={() => {
          setConfirmingDelete(false);
        }}
        title={`Delete ${vehicle.name}?`}
      >
        <p>
          This permanently deletes the rig, its parts and all{" "}
          {history.length === 1
            ? "1 history entry"
            : `${history.length} history entries`}
          . This cannot be undone.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => void handleDeleteRig()}>
            Delete rig
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirmingDelete(false);
            }}
          >
            Keep rig
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
