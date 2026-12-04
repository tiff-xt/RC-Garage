"use client";

import {
  filterGarageRows,
  isFiltering,
  isRetired,
  selectBatteries,
  garageSorts,
  selectGarageRows,
  sortGarageRows,
  type GarageSort,
  type RigStatusFilter,
  type VehicleType,
} from "@rc-fleets/core";
import {
  cn,
  Button,
  buttonStyles,
  Dialog,
  PageHeader,
  FilterSelect,
  LogoMark,
  SectionHeading,
  toast,
} from "@rc-fleets/ui";
import {
  IconFileImport,
  IconMessage,
  IconListCheck,
  IconTrash,
  IconStar,
  IconStarFilled,
  IconPlus,
} from "@tabler/icons-react";
import Link from "next/link";
import {
  useCallback,
  useDeferredValue,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { track } from "@/lib/analytics";
import { compactControl } from "@/lib/compact-control";
import { focusDock } from "@/lib/dock";
import { useFlag } from "@/lib/flags";
import { deletePhotoFilesForVehicle } from "@/lib/photos";
import { useAttention } from "@/lib/use-attention";
import { useCovers } from "@/lib/use-covers";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeLabels, vehicleTypeOptions } from "@/lib/vehicle-types";
import { BackupNudge } from "./backup-nudge";
import { FeedbackPrompt } from "./feedback-prompt";
import { GarageLoading } from "./garage-states";
import { NeedsAttention } from "./needs-attention";
import { RigFormFields } from "./rig-form";
import { LogRunForm } from "./rig-forms";
import { ChatDock, ChatDockTeaser } from "./chat-dock";
import { VehicleCard } from "./vehicle-card";

/**
 * First-run view: one line on the payoff, then the three ways to start as
 * equal choices. Typing to the assistant happens in the chat bar at the
 * bottom, as on every page, so this points there rather than adding a box.
 */
function EmptyGarage({
  onAdd,
  canChat,
  canImport,
}: {
  onAdd: () => void;
  /** The chat bar is on this page, so adding rigs by chat can be offered. */
  canChat: boolean;
  /** Whether importing a list is on offer here. */
  canImport: boolean;
}) {
  return (
    <section
      aria-labelledby="empty-garage-title"
      className="relative overflow-hidden rounded-card border border-border bg-surface shadow-card"
    >
      <div aria-hidden className="hazard h-2" />
      <LogoMark
        aria-hidden
        className="pointer-events-none absolute -right-6 -bottom-8 hidden h-40 w-50 opacity-[0.07] grayscale sm:block"
      />
      <div className="relative flex flex-col items-start gap-4 p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <h2
            id="empty-garage-title"
            className="font-display text-3xl leading-none font-bold tracking-wide uppercase italic"
          >
            Park your first rig
          </h2>
          <p className="max-w-prose text-fg-muted">
            Log what you change on each rig, and next season the answer&rsquo;s
            here with a date on it.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <Button onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add a rig
          </Button>
          {canImport ? (
            <Link
              href="/garage/import"
              className={buttonStyles({ variant: "secondary" })}
              onClick={() => {
                track("Import Opened", { from: "empty garage" });
              }}
            >
              <IconFileImport aria-hidden className="size-5" />
              Paste a list
            </Link>
          ) : null}
          {canChat ? (
            <Button
              variant="secondary"
              onClick={() => {
                track("Chat Focused", { from: "empty garage" });
                focusDock();
              }}
            >
              <IconMessage aria-hidden className="size-5" />
              Tell the assistant
            </Button>
          ) : null}
        </div>
        <p className="max-w-prose text-sm text-fg-muted">
          Pick a popular model and its stock parts fill in for you.
          {canImport ? " A list can be as messy as your notes." : ""}
          {canChat
            ? " Or name your whole fleet in the bar below and the assistant adds it."
            : ""}
        </p>
      </div>
    </section>
  );
}

const statusOptions = [
  { value: "all", label: "Active and sold" },
  { value: "active", label: "Active only" },
  { value: "sold", label: "Sold only" },
] as const;

/**
 * Cards drawn at a time. A garage this size is rare, but drawing only a
 * screenful or two keeps the page quick however many rigs there are.
 */
const PAGE_SIZE = 60;

const gridClass = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

const sortLabels: Record<GarageSort, string> = {
  name: "Sort: name",
  lastRun: "Sort: last run",
  packs: "Sort: most packs",
  due: "Sort: jobs due",
  changed: "Sort: last change",
  added: "Sort: newest",
};
const sortOptions = garageSorts.map((value) => ({
  value,
  label: sortLabels[value],
}));

// The chosen order is remembered in this browser.
const SORT_KEY = "rc-fleets:garage-sort";
const sortListeners = new Set<() => void>();
function readSort(): GarageSort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return garageSorts.find((sort) => sort === saved) ?? "name";
  } catch {
    return "name";
  }
}
function subscribeSort(listener: () => void) {
  sortListeners.add(listener);
  return () => {
    sortListeners.delete(listener);
  };
}
function saveSort(sort: GarageSort) {
  try {
    localStorage.setItem(SORT_KEY, sort);
  } catch {
    // The order still holds for this visit only if it could be saved.
  }
  for (const listener of sortListeners) listener();
}

export function GarageScreen({
  assistantEnabled,
}: {
  /** Whether the assistant is switched on for this deployment. */
  assistantEnabled?: boolean;
}) {
  const garage = useGarage();
  const attention = useAttention();
  const filterId = useId();
  const covers = useCovers(garage?.mode === "account");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<VehicleType | "all">("all");
  const [status, setStatus] = useState<RigStatusFilter>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);
  const sort = useSyncExternalStore<GarageSort>(
    subscribeSort,
    readSort,
    () => "name",
  );
  // Picking rigs for a bulk action. Null when not picking.
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const togglePicked = useCallback((vehicleId: string) => {
    setPicked((current) => {
      if (!current) return current;
      const next = new Set(current);
      if (!next.delete(vehicleId)) next.add(vehicleId);
      return next;
    });
  }, []);
  // Typing stays instant: the box updates at once and the list catches up
  // a moment later if the browser is busy.
  const deferredQuery = useDeferredValue(query);
  // Adding a rig happens in a dialog over the garage, so the list stays in
  // view. The /garage/new page still exists for direct links.
  const [adding, setAdding] = useState(false);
  const openAdd = (from: "garage" | "empty garage" = "garage") => {
    track("Add Rig Opened", { from });
    setAdding(true);
  };

  const nudgeAnswered = useFlag("backup-nudge");
  // Logging a run opens over the garage, for the rig whose card was pressed.
  const [runFor, setRunFor] = useState<string | null>(null);
  const openRun = useCallback((vehicleId: string) => {
    track("Run Logged From Garage");
    setRunFor(vehicleId);
  }, []);

  const data = garage?.data;
  const ownerId = garage?.ownerId;
  // Worked out once each time the garage changes, not on every keystroke.
  const rows = useMemo(
    () =>
      data && ownerId ? selectGarageRows(data, ownerId, vehicleTypeLabels) : [],
    [data, ownerId],
  );
  const filter = useMemo(
    () => ({ query: deferredQuery, type, status, favoritesOnly }),
    [deferredQuery, type, status, favoritesOnly],
  );
  // Filter first, then order, so favourites lead whatever is left.
  const visible = useMemo(
    () => sortGarageRows(filterGarageRows(rows, filter), sort),
    [rows, filter, sort],
  );

  if (!garage) return <GarageLoading />;

  const hasDock = Boolean(assistantEnabled) && garage.mode === "account";
  const runRow = rows.find((row) => row.vehicle.id === runFor);
  const nudging = garage.mode === "guest" && rows.length >= 2 && !nudgeAnswered;
  const addByHand = {
    label: "Add a rig by hand",
    onClick: () => {
      openAdd();
    },
  };

  const entryCount = garage.data.events.length;
  const soldCount = rows.filter((row) => row.sold).length;
  const activeCount = rows.length - soldCount;
  const filtering = isFiltering(filter);
  // Active rigs come first in the list, so a long garage fills with those
  // before any sold ones.
  const drawn = visible.slice(0, shown);
  const hidden = visible.length - drawn.length;
  const active = drawn.filter((row) => !row.sold);
  const sold = drawn.filter((row) => row.sold);
  // Only offer the types this garage has, in the usual order.
  const typesHere = new Set(rows.map((row) => row.vehicle.type));
  const typeOptions = [
    { value: "all", label: "All types" },
    ...vehicleTypeOptions.filter((option) => typesHere.has(option.value)),
  ];
  // Filters, sorting and picking earn their place from the second rig on.
  const showFilters = rows.length > 1 || soldCount > 0;
  const favoriteCount = rows.filter((row) => row.favorite).length;

  const pickedRows = picked
    ? rows.filter((row) => picked.has(row.vehicle.id))
    : [];
  const pickedEntries = picked
    ? garage.data.events.filter((event) => picked.has(event.vehicleId)).length
    : 0;
  const allShownPicked =
    picked !== null &&
    visible.length > 0 &&
    visible.every((row) => picked.has(row.vehicle.id));

  async function handleDeletePicked() {
    if (pickedRows.length === 0 || deleting) return;
    setDeleting(true);
    let done = 0;
    for (const row of pickedRows) {
      try {
        // Stored photo files are not covered by the database delete, so
        // clear them first. Guests have none.
        if (garage?.mode === "account") {
          await deletePhotoFilesForVehicle(row.vehicle.id);
        }
        await garageService().deleteVehicle(row.vehicle.id);
        done += 1;
      } catch {
        // Carry on with the rest and report the count.
      }
    }
    setDeleting(false);
    setConfirmingDelete(false);
    setPicked(null);
    track("Rigs Deleted Together", { rigs: done });
    const missed = pickedRows.length - done;
    toast(
      `${done === 1 ? "Deleted 1 rig." : `Deleted ${String(done)} rigs.`}${
        missed > 0 ? ` ${String(missed)} could not be deleted. Try again.` : ""
      }`,
    );
  }

  function clearFilters() {
    setShown(PAGE_SIZE);
    setQuery("");
    setType("all");
    setStatus("all");
    setFavoritesOnly(false);
  }

  return (
    <div className={cn("flex flex-col gap-5", assistantEnabled && "pb-20")}>
      <PageHeader
        title="Garage"
        subtitle={
          rows.length > 0
            ? `${activeCount === 1 ? "1 rig" : `${activeCount} rigs`}${
                soldCount > 0 ? `, ${soldCount} sold` : ""
              }, ${
                entryCount === 1
                  ? "1 entry in the log"
                  : `${entryCount} entries in the log`
              }`
            : undefined
        }
      >
        {rows.length > 0 && assistantEnabled ? (
          <Link
            href="/garage/import"
            className={buttonStyles({ variant: "secondary" })}
            onClick={() => {
              track("Import Opened", { from: "garage" });
            }}
          >
            <IconFileImport aria-hidden className="size-5" />
            Import
          </Link>
        ) : null}
        {rows.length > 0 ? (
          <Button
            onClick={() => {
              openAdd();
            }}
          >
            <IconPlus aria-hidden className="size-5" />
            Add rig
          </Button>
        ) : null}
      </PageHeader>

      {attention ? <NeedsAttention attention={attention} /> : null}

      {/* One ask at a time: the feedback prompt waits its turn. */}
      {nudging ? (
        <BackupNudge rigCount={rows.length} />
      ) : (
        <FeedbackPrompt entryCount={entryCount} />
      )}

      {rows.length === 0 ? (
        <EmptyGarage
          onAdd={() => {
            openAdd("empty garage");
          }}
          canChat={hasDock}
          canImport={Boolean(assistantEnabled)}
        />
      ) : (
        <>
          {showFilters ? (
            <search className="flex flex-wrap items-center gap-2">
              <label htmlFor={`${filterId}-q`} className="sr-only">
                Search rigs
              </label>
              <input
                id={`${filterId}-q`}
                type="search"
                name="q"
                autoComplete="off"
                placeholder="Search name, make, model or spec"
                className={cn(compactControl, "min-w-40 flex-1 px-3")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setShown(PAGE_SIZE);
                }}
                onBlur={() => {
                  if (query.trim()) track("Garage Filtered", { by: "search" });
                }}
              />
              <FilterSelect
                label="Type"
                name="type"
                options={typeOptions}
                value={type}
                onChange={(event) => {
                  setType(event.target.value as VehicleType | "all");
                  setShown(PAGE_SIZE);
                  track("Garage Filtered", { by: "type" });
                }}
              />
              <FilterSelect
                label="Show"
                name="status"
                options={statusOptions}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as RigStatusFilter);
                  setShown(PAGE_SIZE);
                  track("Garage Filtered", { by: "status" });
                }}
              />
              {favoriteCount > 0 || favoritesOnly ? (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-pressed={favoritesOnly}
                  className={cn(favoritesOnly && "border border-line")}
                  onClick={() => {
                    setFavoritesOnly((current) => !current);
                    setShown(PAGE_SIZE);
                    track("Garage Filtered", { by: "favorites" });
                  }}
                >
                  {favoritesOnly ? (
                    <IconStarFilled aria-hidden className="size-4 text-brand" />
                  ) : (
                    <IconStar aria-hidden className="size-4" />
                  )}
                  Favorites
                </Button>
              ) : null}
              <FilterSelect
                label="Sort rigs"
                name="sort"
                options={sortOptions}
                value={sort}
                onChange={(event) => {
                  const next = garageSorts.find(
                    (option) => option === event.target.value,
                  );
                  if (!next) return;
                  saveSort(next);
                  track("Garage Sorted", { by: next });
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                aria-pressed={picked !== null}
                className={cn("min-h-9", picked && "border border-line")}
                onClick={() => {
                  setPicked((current) => (current ? null : new Set()));
                }}
              >
                <IconListCheck aria-hidden className="size-4" />
                {picked ? "Done" : "Select"}
              </Button>
            </search>
          ) : null}
          <p role="status" className="sr-only">
            {filtering ? `${visible.length} of ${rows.length} rigs shown` : ""}
          </p>

          {visible.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-fg-muted">No rigs match these filters.</p>
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          ) : null}

          {active.length > 0 || (!filtering && sold.length > 0) ? (
            <ul className={gridClass}>
              {active.map((row) => (
                <li key={row.vehicle.id}>
                  <VehicleCard
                    row={row}
                    coverUrl={covers.get(row.vehicle.id)}
                    selection={
                      picked
                        ? {
                            selected: picked.has(row.vehicle.id),
                            onToggle: togglePicked,
                          }
                        : undefined
                    }
                    onLogRun={openRun}
                  />
                </li>
              ))}
            </ul>
          ) : null}

          {sold.length > 0 ? (
            <section
              aria-labelledby="sold-rigs"
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1">
                <SectionHeading id="sold-rigs">Sold</SectionHeading>
                <p className="text-fg-muted">
                  Kept as a record. You can still open and edit them.
                </p>
              </div>
              <ul className={gridClass}>
                {sold.map((row) => (
                  <li key={row.vehicle.id}>
                    <VehicleCard
                      row={row}
                      coverUrl={covers.get(row.vehicle.id)}
                      selection={
                        picked
                          ? {
                              selected: picked.has(row.vehicle.id),
                              onToggle: togglePicked,
                            }
                          : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {hidden > 0 ? (
            <Button
              variant="secondary"
              className="self-center"
              onClick={() => {
                setShown((count) => count + PAGE_SIZE);
              }}
            >
              Show more rigs ({hidden} more)
            </Button>
          ) : null}
        </>
      )}

      {picked ? (
        <div className="glass fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border px-4 py-3 sm:bottom-0 lg:left-(--sidebar-w)">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
            <p role="status" className="mr-1 text-sm font-semibold">
              {picked.size === 1
                ? "1 rig selected"
                : `${String(picked.size)} rigs selected`}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPicked(
                  allShownPicked
                    ? new Set()
                    : new Set(visible.map((row) => row.vehicle.id)),
                );
              }}
            >
              {allShownPicked
                ? "Select none"
                : `Select all ${String(visible.length)} shown`}
            </Button>
            <Button
              size="sm"
              variant="danger"
              aria-disabled={picked.size === 0}
              onClick={() => {
                if (picked.size > 0) setConfirmingDelete(true);
              }}
            >
              <IconTrash aria-hidden className="size-4" />
              Delete
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPicked(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : hasDock ? (
        <ChatDock
          byHand={addByHand}
          placeholder={
            rows.length === 0 ? "List the rigs you own" : "Add rigs, or ask"
          }
          starters={
            rows.length === 0
              ? [
                  "I have a Traxxas Slash 4x4 and an Arrma Kraton 6S",
                  "Help me add my rigs",
                ]
              : [
                  "What maintenance is due?",
                  "Which battery has the most cycles?",
                  "Add another rig",
                ]
          }
        />
      ) : assistantEnabled && garage.mode === "guest" ? (
        <ChatDockTeaser byHand={addByHand} invite="to add rigs by chat" />
      ) : null}

      <Dialog
        open={runRow !== undefined}
        onClose={() => {
          setRunFor(null);
        }}
        title={runRow ? `Log a run on ${runRow.vehicle.name}` : "Log a run"}
      >
        {runRow ? (
          <LogRunForm
            key={runRow.vehicle.id}
            vehicleId={runRow.vehicle.id}
            vehicleType={runRow.vehicle.type}
            batteries={selectBatteries(
              garage.data.items,
              garage.ownerId,
            ).filter((battery) => !isRetired(battery))}
            onLogged={(message) => {
              setRunFor(null);
              toast(message);
            }}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={confirmingDelete}
        onClose={() => {
          if (!deleting) setConfirmingDelete(false);
        }}
        title={
          pickedRows.length === 1
            ? `Delete ${pickedRows[0]?.vehicle.name ?? "this rig"}?`
            : `Delete ${String(pickedRows.length)} rigs?`
        }
      >
        {pickedRows.length > 1 ? (
          <p className="font-semibold break-words">
            {pickedRows
              .slice(0, 6)
              .map((row) => row.vehicle.name)
              .join(", ")}
            {pickedRows.length > 6
              ? ` and ${String(pickedRows.length - 6)} more`
              : ""}
          </p>
        ) : null}
        <p>
          This permanently deletes{" "}
          {pickedRows.length === 1 ? "the rig" : "these rigs"}, with{" "}
          {pickedRows.length === 1 ? "its" : "their"} parts, photos and{" "}
          {pickedEntries === 1
            ? "1 history entry"
            : `${String(pickedEntries)} history entries`}
          . This cannot be undone.
        </p>
        <p className="text-fg-muted">
          To keep a copy first, download a backup from Settings.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="danger"
            aria-disabled={deleting}
            onClick={() => void handleDeletePicked()}
          >
            {deleting
              ? "Deleting…"
              : pickedRows.length === 1
                ? "Delete rig"
                : `Delete ${String(pickedRows.length)} rigs`}
          </Button>
          <Button
            variant="ghost"
            aria-disabled={deleting}
            onClick={() => {
              if (!deleting) setConfirmingDelete(false);
            }}
          >
            Keep {pickedRows.length === 1 ? "it" : "them"}
          </Button>
        </div>
      </Dialog>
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
