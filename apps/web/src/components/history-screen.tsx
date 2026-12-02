"use client";

import {
  entryMatches,
  eventTypes,
  selectHistory,
  selectVehicles,
} from "@rc-garage/core";
import {
  Button,
  buttonStyles,
  Card,
  DisplayHeading,
  Notice,
  SelectField,
  TextField,
} from "@rc-garage/ui";
import { IconCloudUpload, IconDownload } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { todayInputValue } from "@/lib/dates";
import { downloadFile, historyToCsv } from "@/lib/download";
import type { FormStatusState } from "@/lib/forms";
import { useGarage } from "@/lib/use-garage";
import { eventTypeLabels } from "@/lib/vehicle-types";
import { DeleteEntryDialog, EditEntryDialog } from "./entry-dialogs";
import { FormStatus } from "./form-status";
import { GarageLoading } from "./garage-states";
import { HistoryList, type ListedEntry } from "./history-list";

/** Entries logged before a guest is nudged to back them up with an account. */
const BACKUP_NUDGE_THRESHOLD = 5;

export function HistoryScreen() {
  const garage = useGarage();
  const [query, setQuery] = useState("");
  const [vehicleId, setVehicleId] = useState("all");
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState<ListedEntry | null>(null);
  const [deleting, setDeleting] = useState<ListedEntry | null>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);

  if (!garage) return <GarageLoading />;

  const vehicles = selectVehicles(garage.data, garage.ownerId);
  const all = selectHistory(garage.data, garage.ownerId);
  const visible = all.filter(
    (entry) =>
      (vehicleId === "all" || entry.vehicleId === vehicleId) &&
      (type === "all" || entry.type === type) &&
      entryMatches(entry, query),
  );
  const isFiltered = visible.length !== all.length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <DisplayHeading>History</DisplayHeading>
          <p className="text-fg-muted">
            Every change across your garage, newest first.
          </p>
        </div>
        {all.length > 0 ? (
          <Button
            variant="secondary"
            onClick={() => {
              downloadFile(
                `rc-garage-history-${todayInputValue()}.csv`,
                historyToCsv(visible),
                "text/csv",
              );
            }}
          >
            <IconDownload aria-hidden className="size-5" />
            {isFiltered ? "Download these as CSV" : "Download as CSV"}
          </Button>
        ) : null}
      </div>

      {garage.mode === "guest" && all.length >= BACKUP_NUDGE_THRESHOLD ? (
        <Notice icon={<IconCloudUpload aria-hidden className="size-5" />}>
          <p>
            You have logged {all.length} entries, and they exist only in this
            browser. An account keeps them safe and puts them on your phone.
          </p>
          <Link
            href="/signup"
            className="font-semibold text-secondary underline underline-offset-2"
          >
            Create an account
          </Link>
        </Notice>
      ) : null}

      {all.length === 0 ? (
        <Card className="flex flex-col items-start gap-4 p-8">
          <p className="max-w-prose text-fg-muted">
            Nothing logged yet. Add a rig and log a change, and it shows up here
            with its date.
          </p>
          <Link href="/garage" className={buttonStyles()}>
            Go to the garage
          </Link>
        </Card>
      ) : (
        <>
          <form
            role="search"
            aria-label="Filter history"
            onSubmit={(event) => {
              event.preventDefault();
            }}
            className="grid gap-4 sm:grid-cols-3"
          >
            <TextField
              label="Search"
              type="search"
              name="q"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
            <SelectField
              label="Rig"
              name="rig"
              value={vehicleId}
              onChange={(event) => {
                setVehicleId(event.target.value);
              }}
              options={[
                { value: "all", label: "All rigs" },
                ...vehicles.map((v) => ({ value: v.id, label: v.name })),
              ]}
            />
            <SelectField
              label="Kind of entry"
              name="type"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
              }}
              options={[
                { value: "all", label: "All kinds" },
                ...eventTypes.map((value) => ({
                  value,
                  label: eventTypeLabels[value],
                })),
              ]}
            />
          </form>

          <Card className="flex flex-col gap-5">
            <p role="status" className="text-sm text-fg-muted">
              {isFiltered
                ? `Showing ${visible.length} of ${all.length} entries`
                : all.length === 1
                  ? "1 entry"
                  : `${all.length} entries`}
            </p>
            <FormStatus status={status} />
            <HistoryList
              entries={visible}
              emptyMessage="No entries match these filters."
              monthHeading="h2"
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          </Card>
        </>
      )}

      <EditEntryDialog
        entry={editing}
        onClose={() => {
          setEditing(null);
        }}
        onDone={(message) => {
          setEditing(null);
          setStatus({ tone: "success", message });
        }}
      />
      <DeleteEntryDialog
        entry={deleting}
        onClose={() => {
          setDeleting(null);
        }}
        onDone={(message) => {
          setDeleting(null);
          setStatus({ tone: "success", message });
        }}
      />
    </div>
  );
}
