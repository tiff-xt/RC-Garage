"use client";

import {
  GEAR_HISTORY_ID,
  entryMatches,
  eventTypes,
  historyYears,
  inBounds,
  periodBounds,
  selectHistory,
  selectVehicles,
  type HistoryPeriod,
} from "@rc-fleets/core";
import {
  Button,
  buttonStyles,
  cn,
  PageHeader,
  FilterSelect,
  toast,
} from "@rc-fleets/ui";
import {
  IconBattery3,
  IconDownload,
  IconHistory,
  IconHome,
  IconPlus,
} from "@tabler/icons-react";
import Link from "next/link";
import { useId, useState } from "react";
import { track } from "@/lib/analytics";
import { compactControl } from "@/lib/compact-control";
import { todayInputValue } from "@/lib/dates";
import { downloadFile, historyToCsv } from "@/lib/download";
import { useGarage } from "@/lib/use-garage";
import { eventTypeLabels } from "@/lib/vehicle-types";
import { ChatDock, ChatDockTeaser } from "./chat-dock";
import { EmptyState } from "./empty-state";
import { DeleteEntryDialog, EditEntryDialog } from "./entry-dialogs";
import { GarageLoading } from "./garage-states";
import { HistoryList, type ListedEntry } from "./history-list";

/** Entries drawn before the rest wait behind a button. */
const PAGE_SIZE = 100;

export function HistoryScreen({
  assistantEnabled,
}: {
  /** Whether the assistant is switched on for this deployment. */
  assistantEnabled?: boolean;
}) {
  const garage = useGarage();
  const filterId = useId();
  const [query, setQuery] = useState("");
  const [vehicleId, setVehicleId] = useState("all");
  const [type, setType] = useState("all");
  // "all", a number of days as "d:30", a year as "y:2025", or "custom".
  const [when, setWhen] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [editing, setEditing] = useState<ListedEntry | null>(null);
  const [deleting, setDeleting] = useState<ListedEntry | null>(null);

  if (!garage) return <GarageLoading />;

  const vehicles = selectVehicles(garage.data, garage.ownerId);
  const all = selectHistory(garage.data, garage.ownerId);
  const period: HistoryPeriod = when.startsWith("d:")
    ? { kind: "days", days: Number(when.slice(2)) }
    : when.startsWith("y:")
      ? { kind: "year", year: Number(when.slice(2)) }
      : when === "custom"
        ? { kind: "range", from, to }
        : { kind: "all" };
  const bounds = periodBounds(period);
  const visible = all.filter(
    (entry) =>
      (vehicleId === "all" || entry.vehicleId === vehicleId) &&
      (type === "all" || entry.type === type) &&
      inBounds(entry.occurredAt, bounds) &&
      entryMatches(entry, query),
  );
  const isFiltered = visible.length !== all.length;
  const drawn = visible.slice(0, shown);
  const hidden = visible.length - drawn.length;
  const hasDock = Boolean(assistantEnabled) && garage.mode === "account";
  const hasRigs = garage.data.vehicles.length > 0;

  return (
    <div className={cn("flex flex-col gap-5", assistantEnabled && "pb-20")}>
      <PageHeader title="History">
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
      </PageHeader>

      {all.length === 0 ? (
        <EmptyState
          icon={IconHistory}
          title="Your logbook starts here"
          body="Every run, part swap, rebuild and battery change lands here with its date, so next season you can look it up."
          steps={
            hasRigs
              ? [
                  "Open a rig from the garage",
                  "Log a run, swap a part or note a fix",
                  "It shows up here, dated",
                ]
              : [
                  "Add a rig or a battery",
                  "Log runs, part swaps and fixes as you go",
                  "Each one shows up here, dated",
                ]
          }
          actions={
            hasRigs ? (
              <Link href="/garage" className={buttonStyles()}>
                <IconHome aria-hidden className="size-5" />
                Open the garage
              </Link>
            ) : (
              <>
                <Link href="/garage/new" className={buttonStyles()}>
                  <IconPlus aria-hidden className="size-5" />
                  Add a rig
                </Link>
                <Link
                  href="/gear"
                  className={buttonStyles({ variant: "secondary" })}
                >
                  <IconBattery3 aria-hidden className="size-5" />
                  Add batteries
                </Link>
              </>
            )
          }
        />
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
              onBlur={() => {
                if (query.trim()) track("History Filtered", { by: "search" });
              }}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setShown(PAGE_SIZE);
              }}
            />
            <FilterSelect
              label="Rig"
              name="rig"
              className="max-w-48"
              value={vehicleId}
              onChange={(event) => {
                setVehicleId(event.target.value);
                setShown(PAGE_SIZE);
                track("History Filtered", { by: "rig" });
              }}
              options={[
                { value: "all", label: "All rigs and gear" },
                ...vehicles.map((v) => ({ value: v.id, label: v.name })),
                { value: GEAR_HISTORY_ID, label: "Gear" },
              ]}
            />
            <FilterSelect
              label="Kind of entry"
              name="type"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setShown(PAGE_SIZE);
                track("History Filtered", { by: "kind" });
              }}
              options={[
                { value: "all", label: "All kinds" },
                ...eventTypes.map((value) => ({
                  value,
                  label: eventTypeLabels[value],
                })),
              ]}
            />
            <FilterSelect
              label="When"
              name="when"
              value={when}
              onChange={(event) => {
                setWhen(event.target.value);
                setShown(PAGE_SIZE);
                track("History Filtered", { by: "when" });
              }}
              options={[
                { value: "all", label: "Any time" },
                { value: "d:30", label: "Last 30 days" },
                { value: "d:90", label: "Last 90 days" },
                ...historyYears(all).map((year) => ({
                  value: `y:${String(year)}`,
                  label: String(year),
                })),
                { value: "custom", label: "Between dates" },
              ]}
            />
            {when === "custom" ? (
              <div className="flex w-full flex-wrap items-center gap-2 text-sm">
                <label htmlFor={`${filterId}-from`} className="text-fg-muted">
                  From
                </label>
                <input
                  id={`${filterId}-from`}
                  type="date"
                  name="from"
                  max={to || todayInputValue()}
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    setShown(PAGE_SIZE);
                  }}
                  className={cn(compactControl, "px-2")}
                />
                <label htmlFor={`${filterId}-to`} className="text-fg-muted">
                  to
                </label>
                <input
                  id={`${filterId}-to`}
                  type="date"
                  name="to"
                  min={from || undefined}
                  max={todayInputValue()}
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value);
                    setShown(PAGE_SIZE);
                  }}
                  className={cn(compactControl, "px-2")}
                />
              </div>
            ) : null}
          </form>

          <p role="status" className="-mb-2 text-xs text-fg-muted">
            {isFiltered
              ? `Showing ${visible.length} of ${all.length} entries`
              : all.length === 1
                ? "1 entry"
                : `${all.length} entries`}
          </p>
          <HistoryList
            entries={drawn}
            emptyMessage="No entries match these filters."
            monthHeading="h2"
            onEdit={setEditing}
            onDelete={setDeleting}
          />
          {hidden > 0 ? (
            <Button
              variant="secondary"
              className="self-center"
              onClick={() => {
                setShown((count) => count + PAGE_SIZE);
              }}
            >
              Show older entries ({hidden} more)
            </Button>
          ) : null}
        </>
      )}

      {hasDock ? (
        <ChatDock
          placeholder="Ask about your history"
          starters={[
            "When did I last change diff oil?",
            "What did I change last month?",
            "How many packs have I run this year?",
          ]}
        />
      ) : assistantEnabled && garage.mode === "guest" ? (
        <ChatDockTeaser invite="to ask about your history" />
      ) : null}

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
