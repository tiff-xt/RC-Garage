"use client";

import {
  cellCounts,
  filterBatteries,
  filterSpares,
  gearStats,
  partLabel,
  selectVehicles,
  slotCounts,
  type BatterySortKey,
  type GearStats,
  type Item,
  type SortOrder,
  type SpareSortKey,
} from "@rc-fleets/core";
import {
  Button,
  cn,
  Dialog,
  FilterSelect,
  PageHeader,
  TabPanel,
  Tabs,
  toast,
} from "@rc-fleets/ui";
import { IconBattery3, IconPackage, IconPlus } from "@tabler/icons-react";
import {
  useDeferredValue,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { track } from "@/lib/analytics";
import { compactControl } from "@/lib/compact-control";
import { formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { garageService, useGarage } from "@/lib/use-garage";
import { BatteryForm } from "./batteries";
import { ChatDock, ChatDockTeaser } from "./chat-dock";
import { EmptyState } from "./empty-state";
import { GarageLoading } from "./garage-states";
import { BatteryTable, SpareTable } from "./gear-tables";
import { FitSpareDialog, SpareForm } from "./spares";

/** Rows drawn at first, and added by each "Show more". */
const PAGE_SIZE = 50;

type GearTab = "batteries" | "spares";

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
          ? "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted"
          : "sr-only"
      }
    >
      {filtering ? (
        <>
          <p>
            {shown === 0
              ? `No ${noun} match.`
              : `Showing ${shown} of ${total} ${noun}.`}
          </p>
          <Button size="sm" variant="secondary" onClick={onClear}>
            Clear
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
    <Button
      size="sm"
      variant="secondary"
      className="self-center"
      onClick={onClick}
    >
      Show more {noun} ({hidden} more)
    </Button>
  );
}

/** Search, then any filters, then the add button, on one line where it fits. */
function Toolbar({
  searchLabel,
  placeholder,
  query,
  onQuery,
  addLabel,
  onAdd,
  children,
}: {
  searchLabel: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  addLabel: string;
  onAdd: () => void;
  /** Filter controls, between the search box and the add button. */
  children?: ReactNode;
}) {
  const inputId = useId();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <search className="min-w-40 flex-1">
        <label htmlFor={inputId} className="sr-only">
          {searchLabel}
        </label>
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            onQuery(event.target.value);
          }}
          className={cn(compactControl, "w-full px-3")}
        />
      </search>
      {children}
      <Button size="sm" className="min-h-9 shrink-0" onClick={onAdd}>
        <IconPlus aria-hidden className="size-4" />
        {addLabel}
      </Button>
    </div>
  );
}

/** A row of headline figures above a table. */
function Figures({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col">
          <dt className="text-xs text-fg-muted">{item.label}</dt>
          <dd className="text-lg leading-tight font-semibold tabular-nums">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function BatteriesTab({
  batteries,
  stats,
  onAdd,
  onEdit,
}: {
  batteries: Item[];
  stats: GearStats;
  onAdd: () => void;
  onEdit: (battery: Item) => void;
}) {
  const [query, setQuery] = useState("");
  // "all", "retired", or a cell count such as "6".
  const [group, setGroup] = useState("all");
  const [order, setOrder] = useState<SortOrder<BatterySortKey>>({
    by: "name",
    descending: false,
  });
  const [shown, setShown] = useState(PAGE_SIZE);
  // Typing stays instant with a long list: the box updates at once and the
  // rows catch up a moment later if the browser is busy.
  const deferredQuery = useDeferredValue(query);

  const sizes = useMemo(() => cellCounts(batteries), [batteries]);
  const visible = useMemo(
    () =>
      filterBatteries(batteries, {
        query: deferredQuery,
        cells: group === "all" || group === "retired" ? "all" : Number(group),
        status: group === "retired" ? "retired" : "all",
        sort: order,
      }),
    [batteries, deferredQuery, group, order],
  );

  if (batteries.length === 0) {
    return (
      <EmptyState
        headingLevel={3}
        icon={IconBattery3}
        title="No packs yet"
        body="Keep count of every pack’s cycles without a notebook."
        steps={[
          "Add your packs, with cells and capacity",
          "When you log a run, tick the packs you used",
          "Each one gains a cycle and a last-used date",
        ]}
        actions={
          <Button onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add a battery
          </Button>
        }
      />
    );
  }

  const dated = batteries.filter((battery) => battery.lastUsedOn !== null);
  const lastUsed = dated.reduce(
    (latest, battery) =>
      battery.lastUsedOn !== null && battery.lastUsedOn > latest
        ? battery.lastUsedOn
        : latest,
    "",
  );
  return (
    <div className="flex flex-col gap-4">
      <Figures
        items={[
          { label: "In use", value: String(stats.batteriesInUse) },
          { label: "Retired", value: String(stats.batteriesRetired) },
          {
            label: "Cycles in total",
            value: stats.cycles.toLocaleString("en-US"),
          },
          {
            label: "Last used",
            value: lastUsed ? formatDay(lastUsed) : "Not yet",
          },
        ]}
      />
      <Toolbar
        searchLabel="Search batteries"
        placeholder="Search name, brand, size, plug or notes"
        query={query}
        onQuery={(next) => {
          setQuery(next);
          setShown(PAGE_SIZE);
        }}
        addLabel="Add a battery"
        onAdd={onAdd}
      >
        <FilterSelect
          label="Filter batteries"
          value={group}
          onChange={(event) => {
            setGroup(event.target.value);
            setShown(PAGE_SIZE);
            track("Gear Filtered", { tab: "batteries", by: "group" });
          }}
          options={[
            { value: "all", label: "All batteries" },
            ...sizes.map((size) => ({
              value: String(size.cells),
              label: `${String(size.cells)}S (${String(size.count)})`,
            })),
            ...(stats.batteriesRetired > 0
              ? [
                  {
                    value: "retired",
                    label: `Retired (${String(stats.batteriesRetired)})`,
                  },
                ]
              : []),
          ]}
        />
      </Toolbar>
      <FilterSummary
        shown={visible.length}
        total={batteries.length}
        noun="batteries"
        onClear={() => {
          setQuery("");
          setGroup("all");
          setShown(PAGE_SIZE);
        }}
      />
      {visible.length > 0 ? (
        <BatteryTable
          batteries={visible.slice(0, shown)}
          order={order}
          onSort={setOrder}
          onEdit={onEdit}
        />
      ) : null}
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
  stats,
  onAdd,
  onFit,
  onEdit,
}: {
  spares: Item[];
  stats: GearStats;
  onAdd: () => void;
  onFit: (spare: Item) => void;
  onEdit: (spare: Item) => void;
}) {
  const [query, setQuery] = useState("");
  const [slot, setSlot] = useState("all");
  const [order, setOrder] = useState<SortOrder<SpareSortKey>>({
    by: "kind",
    descending: false,
  });
  const [shown, setShown] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);

  const kinds = useMemo(() => slotCounts(spares), [spares]);
  const visible = useMemo(
    () => filterSpares(spares, { query: deferredQuery, slot, sort: order }),
    [spares, deferredQuery, slot, order],
  );

  if (spares.length === 0) {
    return (
      <EmptyState
        headingLevel={3}
        icon={IconPackage}
        title="The parts bin is empty"
        body="Spares you bought ahead and parts you took off a rig, each with its story."
        steps={[
          "Add a spare, or keep a part when you take it off a rig",
          "It waits here with its history",
          "Fit it to another rig when you need it",
        ]}
        actions={
          <Button onClick={onAdd}>
            <IconPlus aria-hidden className="size-5" />
            Add a spare
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Figures
        items={[
          { label: "Spares", value: String(stats.spares) },
          { label: "Pieces", value: String(stats.sparePieces) },
          {
            label: "Value of priced parts",
            value: formatMoney(stats.sparesValue),
          },
          { label: "With no price", value: String(stats.unpricedSpares) },
        ]}
      />
      <Toolbar
        searchLabel="Search spares"
        placeholder="Search name, brand, kind, part number or rig"
        query={query}
        onQuery={(next) => {
          setQuery(next);
          setShown(PAGE_SIZE);
        }}
        addLabel="Add a spare"
        onAdd={onAdd}
      >
        <FilterSelect
          label="Filter spares by kind"
          value={slot}
          onChange={(event) => {
            setSlot(event.target.value);
            setShown(PAGE_SIZE);
            track("Gear Filtered", { tab: "spares", by: "kind" });
          }}
          options={[
            { value: "all", label: "All kinds" },
            ...kinds.map((kind) => ({
              value: kind.slot,
              label: `${kind.slot} (${String(kind.count)})`,
            })),
          ]}
        />
      </Toolbar>
      <FilterSummary
        shown={visible.length}
        total={spares.length}
        noun="spares"
        onClear={() => {
          setQuery("");
          setSlot("all");
          setShown(PAGE_SIZE);
        }}
      />
      {visible.length > 0 ? (
        <SpareTable
          spares={visible.slice(0, shown)}
          order={order}
          onSort={setOrder}
          onFit={onFit}
          onEdit={onEdit}
        />
      ) : null}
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
export function GearScreen({
  assistantEnabled,
}: {
  /** Whether the assistant is switched on for this deployment. */
  assistantEnabled?: boolean;
}) {
  const garage = useGarage();
  const baseId = useId();
  const [tab, setTab] = useState<GearTab>("batteries");
  // The spare being edited, "new" while adding one, or null when closed.
  const [spare, setSpare] = useState<Item | "new" | null>(null);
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

  // The plus on the chat bar adds to whichever tab is showing.
  const addByHand =
    tab === "batteries"
      ? {
          label: "Add a battery by hand",
          onClick: () => {
            setBattery("new");
          },
        }
      : {
          label: "Add a spare by hand",
          onClick: () => {
            setSpare("new");
          },
        };

  const batteryDone = (message: string) => {
    setBattery(null);
    setDeleting(null);
    toast(message);
  };
  const done = (message: string) => {
    setSpare(null);
    setFitting(null);
    setDeleting(null);
    toast(message);
  };

  return (
    <div className={cn("flex flex-col gap-5", assistantEnabled && "pb-20")}>
      <PageHeader title="Gear">
        <Tabs
          size="sm"
          label="Kinds of gear"
          baseId={baseId}
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "batteries",
              label: (
                <>
                  <IconBattery3 aria-hidden className="size-4" />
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
                  <IconPackage aria-hidden className="size-4" />
                  Parts bin
                  <span className="font-normal text-fg-muted">
                    {spares.length}
                  </span>
                </>
              ),
            },
          ]}
        />
      </PageHeader>

      <div>
        <TabPanel baseId={baseId} id="batteries" active={tab === "batteries"}>
          <h2 className="sr-only">Batteries</h2>
          <BatteriesTab
            batteries={batteries}
            stats={stats}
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
            stats={stats}
            onAdd={() => {
              setSpare("new");
            }}
            onFit={setFitting}
            onEdit={setSpare}
          />
        </TabPanel>
      </div>

      {assistantEnabled && garage.mode === "account" ? (
        <ChatDock
          byHand={addByHand}
          placeholder="Ask about your gear"
          starters={[
            "Which battery has the most cycles?",
            "Which packs have I not used lately?",
            "What spares do I have?",
          ]}
        />
      ) : assistantEnabled && garage.mode === "guest" ? (
        <ChatDockTeaser byHand={addByHand} invite="to ask about your gear" />
      ) : null}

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
        open={spare !== null && deleting === null}
        onClose={() => {
          setSpare(null);
        }}
        title={
          spare === "new" || spare === null
            ? "Add a spare"
            : `Edit ${partLabel(spare)}`
        }
      >
        <SpareForm
          key={spare === "new" || spare === null ? "new" : spare.id}
          ownerId={garage.ownerId}
          spare={spare === "new" || spare === null ? undefined : spare}
          onDone={done}
          onDelete={() => {
            if (spare !== "new") setDeleting(spare);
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
            threw out
            {deleting && deleting.quantity > 1
              ? `, all ${deleting.quantity} of them`
              : ""}
            . The history on any rig it came off stays.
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
