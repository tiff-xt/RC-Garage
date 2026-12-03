"use client";

import {
  cellCounts,
  filterBatteries,
  filterSpares,
  gearStats,
  groupSparesBySlot,
  partLabel,
  selectVehicles,
  slotCounts,
  type BatterySort,
  type BatteryStatusFilter,
  type Item,
  type SpareSort,
} from "@rc-fleets/core";
import {
  Button,
  Dialog,
  DisplayHeading,
  SelectField,
  TabPanel,
  Tabs,
  TextField,
  cn,
  toast,
} from "@rc-fleets/ui";
import { IconBattery3, IconPackage, IconPlus } from "@tabler/icons-react";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { track } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { garageService, useGarage } from "@/lib/use-garage";
import { BatteryCard, BatteryForm } from "./batteries";
import { GarageLoading } from "./garage-states";
import { AddSpareForm, FitSpareDialog, SpareCard } from "./spares";

/** Search and filters appear once a list is long enough to need them. */
const FILTERS_FROM = 7;
/** Cards drawn at first, and added by each "Show more". */
const PAGE_SIZE = 24;
const gridClass = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const toolbarClass =
  "grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]";

type GearTab = "batteries" | "spares";

const batteryStatusOptions = [
  { value: "all", label: "In use and retired" },
  { value: "active", label: "In use only" },
  { value: "retired", label: "Retired only" },
] as const;

const batterySortOptions = [
  { value: "name", label: "Name" },
  { value: "most-cycles", label: "Most cycles" },
  { value: "fewest-cycles", label: "Fewest cycles" },
  { value: "newest", label: "Newest" },
] as const;

const spareSortOptions = [
  { value: "kind", label: "Kind of part" },
  { value: "name", label: "Name" },
  { value: "price", label: "Price, highest first" },
  { value: "newest", label: "Newest" },
] as const;

/** One headline number at the top of the page. */
function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | undefined;
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-card border border-border bg-surface px-5 py-4">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="font-display text-4xl leading-none font-bold tracking-wide italic">
        {value}
      </dd>
      {note ? <dd className="text-sm text-fg-muted">{note}</dd> : null}
    </div>
  );
}

/** Says how many are showing while a filter hides some, and offers a way out. */
function FilterSummary({
  shown,
  total,
  noun,
  onClear,
}: {
  shown: number;
  total: number;
  noun: string;
  onClear: () => void;
}) {
  const filtering = shown !== total;
  return (
    <div
      role="status"
      className={
        filtering
          ? "flex flex-wrap items-center gap-x-4 gap-y-2 text-fg-muted"
          : "sr-only"
      }
    >
      {filtering ? (
        <>
          <p>
            {shown === 0
              ? `No ${noun} match these filters.`
              : `Showing ${shown} of ${total} ${noun}.`}
          </p>
          <Button variant="secondary" onClick={onClear}>
            Clear filters
          </Button>
        </>
      ) : null}
    </div>
  );
}

function ShowMore({
  hidden,
  noun,
  onClick,
}: {
  hidden: number;
  noun: string;
  onClick: () => void;
}) {
  if (hidden <= 0) return null;
  return (
    <Button variant="secondary" className="self-center" onClick={onClick}>
      Show more {noun} ({hidden} more)
    </Button>
  );
}

function BatteriesTab({
  batteries,
  mostCycles,
  onAdd,
  onEdit,
}: {
  batteries: Item[];
  mostCycles: number;
  onAdd: () => void;
  onEdit: (battery: Item) => void;
}) {
  const [query, setQuery] = useState("");
  const [cells, setCells] = useState("all");
  const [status, setStatus] = useState<BatteryStatusFilter>("all");
  const [sort, setSort] = useState<BatterySort>("name");
  const [shown, setShown] = useState(PAGE_SIZE);
  // Typing stays instant with a long list: the box updates at once and the
  // cards catch up a moment later if the browser is busy.
  const deferredQuery = useDeferredValue(query);

  const sizes = useMemo(() => cellCounts(batteries), [batteries]);
  const visible = useMemo(
    () =>
      filterBatteries(batteries, {
        query: deferredQuery,
        cells: cells === "all" ? "all" : Number(cells),
        status,
        sort,
      }),
    [batteries, deferredQuery, cells, status, sort],
  );
  const reset = () => {
    setShown(PAGE_SIZE);
  };

  if (batteries.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-card border border-dashed border-border-strong p-8">
        <p className="max-w-prose text-fg-muted">
          No batteries yet. Add your packs to keep count of their cycles. When
          you log a run you can tick the packs you used, and each one gains a
          cycle.
        </p>
        <Button onClick={onAdd}>
          <IconPlus aria-hidden className="size-5" />
          Add a battery
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {batteries.length >= FILTERS_FROM ? (
        <search
          className={cn(
            toolbarClass,
            "lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]",
          )}
        >
          <TextField
            label="Search batteries"
            type="search"
            name="q"
            autoComplete="off"
            placeholder="Name, brand, size or notes"
            className="col-span-2 lg:col-span-1"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              reset();
            }}
          />
          <SelectField
            label="Cells"
            name="cells"
            value={cells}
            onChange={(event) => {
              setCells(event.target.value);
              reset();
              track("Gear Filtered", { tab: "batteries", by: "cells" });
            }}
            options={[
              { value: "all", label: "All sizes" },
              ...sizes.map((size) => ({
                value: String(size.cells),
                label: `${size.cells}S (${size.count})`,
              })),
            ]}
          />
          <SelectField
            label="Show"
            name="status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as BatteryStatusFilter);
              reset();
              track("Gear Filtered", { tab: "batteries", by: "status" });
            }}
            options={batteryStatusOptions}
          />
          <SelectField
            label="Sort by"
            name="sort"
            className="col-span-2 lg:col-span-1"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as BatterySort);
              reset();
              track("Gear Filtered", { tab: "batteries", by: "sort" });
            }}
            options={batterySortOptions}
          />
          <Button className="col-span-2 lg:col-span-1" onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add a battery
          </Button>
        </search>
      ) : (
        <Button className="self-start" onClick={onAdd}>
          <IconPlus aria-hidden className="size-5" />
          Add a battery
        </Button>
      )}

      <FilterSummary
        shown={visible.length}
        total={batteries.length}
        noun="batteries"
        onClear={() => {
          setQuery("");
          setCells("all");
          setStatus("all");
          reset();
        }}
      />

      <ul className={gridClass}>
        {visible.slice(0, shown).map((battery) => (
          <BatteryCard
            key={battery.id}
            battery={battery}
            mostCycles={mostCycles}
            onEdit={() => {
              onEdit(battery);
            }}
          />
        ))}
      </ul>
      <ShowMore
        hidden={visible.length - shown}
        noun="batteries"
        onClick={() => {
          setShown((count) => count + PAGE_SIZE);
        }}
      />
    </div>
  );
}

function SparesTab({
  spares,
  onAdd,
  onFit,
  onDelete,
}: {
  spares: Item[];
  onAdd: () => void;
  onFit: (spare: Item) => void;
  onDelete: (spare: Item) => void;
}) {
  const [query, setQuery] = useState("");
  const [slot, setSlot] = useState("all");
  const [sort, setSort] = useState<SpareSort>("kind");
  const [shown, setShown] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);

  const kinds = useMemo(() => slotCounts(spares), [spares]);
  const visible = useMemo(
    () => filterSpares(spares, { query: deferredQuery, slot, sort }),
    [spares, deferredQuery, slot, sort],
  );
  const drawn = visible.slice(0, shown);
  // Sorted by kind, the list reads best under a heading per kind.
  const groups = useMemo(
    () => (sort === "kind" ? groupSparesBySlot(drawn) : null),
    // `drawn` is a fresh array each time; its inputs say when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sort, visible, shown],
  );
  const reset = () => {
    setShown(PAGE_SIZE);
  };

  if (spares.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-card border border-dashed border-border-strong p-8">
        <p className="max-w-prose text-fg-muted">
          The parts bin is empty. When you take a part off a rig, choose to keep
          it and it lands here, ready to fit to another rig with its story
          intact. You can also add spares you bought ahead.
        </p>
        <Button onClick={onAdd}>
          <IconPlus aria-hidden className="size-5" />
          Add a spare
        </Button>
      </div>
    );
  }

  const card = (spare: Item) => (
    <SpareCard
      key={spare.id}
      spare={spare}
      heading={groups ? "h4" : "h3"}
      onFit={() => {
        onFit(spare);
      }}
      onDelete={() => {
        onDelete(spare);
      }}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      {spares.length >= FILTERS_FROM ? (
        <search className={toolbarClass}>
          <TextField
            label="Search spares"
            type="search"
            name="q"
            autoComplete="off"
            placeholder="Name, brand, kind or the rig it came off"
            className="col-span-2 lg:col-span-1"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              reset();
            }}
          />
          <SelectField
            label="Kind of part"
            name="slot"
            value={slot}
            onChange={(event) => {
              setSlot(event.target.value);
              reset();
              track("Gear Filtered", { tab: "spares", by: "kind" });
            }}
            options={[
              { value: "all", label: "All kinds" },
              ...kinds.map((kind) => ({
                value: kind.slot,
                label: `${kind.slot} (${kind.count})`,
              })),
            ]}
          />
          <SelectField
            label="Sort by"
            name="sort"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SpareSort);
              reset();
              track("Gear Filtered", { tab: "spares", by: "sort" });
            }}
            options={spareSortOptions}
          />
          <Button className="col-span-2 lg:col-span-1" onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add a spare
          </Button>
        </search>
      ) : (
        <Button className="self-start" onClick={onAdd}>
          <IconPlus aria-hidden className="size-5" />
          Add a spare
        </Button>
      )}

      <FilterSummary
        shown={visible.length}
        total={spares.length}
        noun="spares"
        onClear={() => {
          setQuery("");
          setSlot("all");
          reset();
        }}
      />

      {groups ? (
        groups.map((group) => (
          <section
            key={group.slot}
            aria-label={`${group.slot} spares`}
            className="flex flex-col gap-3"
          >
            <h3 className="flex items-baseline gap-2 text-sm font-semibold tracking-wider text-fg-muted uppercase">
              {group.slot}
              <span className="font-normal tracking-normal normal-case">
                {group.spares.length}
              </span>
            </h3>
            <ul className={gridClass}>{group.spares.map(card)}</ul>
          </section>
        ))
      ) : (
        <ul className={gridClass}>{drawn.map(card)}</ul>
      )}
      <ShowMore
        hidden={visible.length - shown}
        noun="spares"
        onClick={() => {
          setShown((count) => count + PAGE_SIZE);
        }}
      />
    </div>
  );
}

/**
 * Gear that belongs to the person rather than to one rig: battery packs and
 * spare parts. Each kind has its own tab with search, filters and sorting,
 * so the page stays easy to move around however much there is.
 */
export function GearScreen() {
  const garage = useGarage();
  const baseId = useId();
  const [tab, setTab] = useState<GearTab>("batteries");
  const [adding, setAdding] = useState(false);
  const [fitting, setFitting] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  // The battery being edited, "new" while adding one, or null when closed.
  const [battery, setBattery] = useState<Item | "new" | null>(null);

  const items = garage?.data.items;
  const ownerId = garage?.ownerId;
  const batteries = useMemo(
    () =>
      (items ?? []).filter(
        (item) => item.kind === "battery" && item.ownerId === ownerId,
      ),
    [items, ownerId],
  );
  const spares = useMemo(
    () =>
      (items ?? []).filter(
        (item) => item.kind === "spare" && item.ownerId === ownerId,
      ),
    [items, ownerId],
  );
  const stats = useMemo(
    () => gearStats(items ?? [], ownerId ?? ""),
    [items, ownerId],
  );

  if (!garage) return <GarageLoading />;
  const vehicles = selectVehicles(garage.data, garage.ownerId);

  const batteryDone = (message: string) => {
    setBattery(null);
    setDeleting(null);
    toast(message);
  };
  const done = (message: string) => {
    setAdding(false);
    setFitting(null);
    setDeleting(null);
    toast(message);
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

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Batteries in use"
          value={String(stats.batteriesInUse)}
          note={
            stats.batteriesRetired > 0
              ? `${stats.batteriesRetired} retired`
              : undefined
          }
        />
        <Stat label="Cycles on them" value={String(stats.cycles)} />
        <Stat label="Spare parts" value={String(stats.spares)} />
        <Stat
          label="Spares worth"
          value={formatMoney(stats.sparesValue)}
          note={
            stats.unpricedSpares > 0
              ? `${stats.unpricedSpares} with no price`
              : undefined
          }
        />
      </dl>

      <div className="flex flex-col gap-6">
        <Tabs
          label="Kinds of gear"
          baseId={baseId}
          active={tab}
          onChange={setTab}
          className="self-start"
          tabs={[
            {
              id: "batteries",
              label: (
                <>
                  <IconBattery3 aria-hidden className="size-5" />
                  Batteries
                  <span className="font-normal text-fg-muted">
                    {batteries.length}
                  </span>
                </>
              ),
            },
            {
              id: "spares",
              label: (
                <>
                  <IconPackage aria-hidden className="size-5" />
                  Parts bin
                  <span className="font-normal text-fg-muted">
                    {spares.length}
                  </span>
                </>
              ),
            },
          ]}
        />
        <TabPanel baseId={baseId} id="batteries" active={tab === "batteries"}>
          <h2 className="sr-only">Batteries</h2>
          <BatteriesTab
            batteries={batteries}
            mostCycles={stats.mostCycles}
            onAdd={() => {
              setBattery("new");
            }}
            onEdit={setBattery}
          />
        </TabPanel>
        <TabPanel baseId={baseId} id="spares" active={tab === "spares"}>
          <h2 className="sr-only">Parts bin</h2>
          <SparesTab
            spares={spares}
            onAdd={() => {
              setAdding(true);
            }}
            onFit={setFitting}
            onDelete={setDeleting}
          />
        </TabPanel>
      </div>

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
