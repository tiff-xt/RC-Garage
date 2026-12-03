"use client";

import {
  GEAR_HISTORY_ID,
  entryMatches,
  eventTypes,
  selectHistory,
  selectVehicles,
} from "@rc-fleets/core";
import {
  Button,
  buttonStyles,
  Card,
  cn,
  DisplayHeading,
  toast,
} from "@rc-fleets/ui";
import { IconDownload } from "@tabler/icons-react";
import Link from "next/link";
import { useId, useState } from "react";
import { compactControl } from "@/lib/compact-control";
import { todayInputValue } from "@/lib/dates";
import { downloadFile, historyToCsv } from "@/lib/download";
import { useGarage } from "@/lib/use-garage";
import { eventTypeLabels } from "@/lib/vehicle-types";
import { DeleteEntryDialog, EditEntryDialog } from "./entry-dialogs";
import { GarageLoading } from "./garage-states";
import { HistoryList, type ListedEntry } from "./history-list";

export function HistoryScreen() {
  const garage = useGarage();
  const filterId = useId();
  const [query, setQuery] = useState("");
  const [vehicleId, setVehicleId] = useState("all");
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState<ListedEntry | null>(null);
  const [deleting, setDeleting] = useState<ListedEntry | null>(null);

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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DisplayHeading>History</DisplayHeading>
        {all.length > 0 ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              downloadFile(
                `rc-fleets-history-${todayInputValue()}.csv`,
                historyToCsv(visible),
                "text/csv",
              );
            }}
          >
            <IconDownload aria-hidden className="size-4" />
            {isFiltered ? "Download these as CSV" : "Download as CSV"}
          </Button>
        ) : null}
      </div>

      {all.length === 0 ? (
        <Card className="flex flex-col items-start gap-4 p-8">
          <p className="max-w-prose text-fg-muted">
            Nothing logged yet. Add a rig, a battery or a spare part, and every
            change shows up here with its date.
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
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor={`${filterId}-q`} className="sr-only">
              Search history
            </label>
            <input
              id={`${filterId}-q`}
              type="search"
              name="q"
              autoComplete="off"
              placeholder="Search history"
              className={cn(compactControl, "min-w-40 flex-1 px-3")}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
            <label htmlFor={`${filterId}-rig`} className="sr-only">
              Rig
            </label>
            <select
              id={`${filterId}-rig`}
              name="rig"
              className={cn(compactControl, "max-w-44 px-2")}
              value={vehicleId}
              onChange={(event) => {
                setVehicleId(event.target.value);
              }}
            >
              <option value="all">All rigs and gear</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
              <option value={GEAR_HISTORY_ID}>Gear</option>
            </select>
            <label htmlFor={`${filterId}-type`} className="sr-only">
              Kind of entry
            </label>
            <select
              id={`${filterId}-type`}
              name="type"
              className={cn(compactControl, "px-2")}
              value={type}
              onChange={(event) => {
                setType(event.target.value);
              }}
            >
              <option value="all">All kinds</option>
              {eventTypes.map((value) => (
                <option key={value} value={value}>
                  {eventTypeLabels[value]}
                </option>
              ))}
            </select>
          </form>

          <p role="status" className="-mb-2 text-xs text-fg-muted">
            {isFiltered
              ? `Showing ${visible.length} of ${all.length} entries`
              : all.length === 1
                ? "1 entry"
                : `${all.length} entries`}
          </p>
          <HistoryList
            entries={visible}
            emptyMessage="No entries match these filters."
            monthHeading="h2"
            onEdit={setEditing}
            onDelete={setDeleting}
          />
        </>
      )}

      <EditEntryDialog
        entry={editing}
        onClose={() => {
          setEditing(null);
        }}
        onDone={(message) => {
          setEditing(null);
          toast(message);
        }}
      />
      <DeleteEntryDialog
        entry={deleting}
        onClose={() => {
          setDeleting(null);
        }}
        onDone={(message) => {
          setDeleting(null);
          toast(message);
        }}
      />
    </div>
  );
}
