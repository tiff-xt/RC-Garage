"use client";

import {
  filterGarageRows,
  isFiltering,
  selectGarageRows,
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
} from "@rc-fleets/ui";
import {
  IconFileImport,
  IconStar,
  IconStarFilled,
  IconPlus,
} from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { track } from "@/lib/analytics";
import { compactControl } from "@/lib/compact-control";
import { addSampleRig } from "@/lib/sample";
import { useAttention } from "@/lib/use-attention";
import { useCovers } from "@/lib/use-covers";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeLabels, vehicleTypeOptions } from "@/lib/vehicle-types";
import { FeedbackPrompt } from "./feedback-prompt";
import { GarageLoading } from "./garage-states";
import { NeedsAttention } from "./needs-attention";
import { RigFormFields } from "./rig-form";
import { ChatDock, ChatDockTeaser } from "./chat-dock";
import { VehicleCard } from "./vehicle-card";

/** First-run view: explains the payoff and offers two ways to start. */
function EmptyGarage({
  ownerId,
  onAdd,
  canChat,
  canImport,
}: {
  ownerId: string;
  onAdd: () => void;
  /** The chat bar is on this page, so adding rigs by chat can be offered. */
  canChat: boolean;
  /** Whether importing a list is on offer here. */
  canImport: boolean;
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
        {canChat ? (
          <p className="max-w-prose text-fg-muted">
            Got a whole fleet? Tell the assistant in the bar below what you own,
            such as &ldquo;a Traxxas Slash 4x4, an Arrma Kraton 6S and a 5 inch
            FPV quad&rdquo;, and it will add them all at once.
          </p>
        ) : null}
        {canImport ? (
          <p className="max-w-prose text-fg-muted">
            Already keep a list?{" "}
            <Link
              href="/garage/import"
              className="font-semibold text-secondary underline underline-offset-2"
              onClick={() => {
                track("Import Opened", { from: "empty garage" });
              }}
            >
              Import it from a spreadsheet or your notes
            </Link>
            , however messy.
          </p>
        ) : null}
      </div>
    </div>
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
  const visible = useMemo(() => filterGarageRows(rows, filter), [rows, filter]);

  if (!garage) return <GarageLoading />;

  const hasDock = Boolean(assistantEnabled) && garage.mode === "account";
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
  // Filters earn their place once there is something to sort through.
  const showFilters = rows.length > 3 || soldCount > 0;
  const favoriteCount = rows.filter((row) => row.favorite).length;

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

      <FeedbackPrompt entryCount={entryCount} />

      {rows.length === 0 ? (
        <EmptyGarage
          ownerId={garage.ownerId}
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

      {hasDock ? (
        <ChatDock
          byHand={addByHand}
          placeholder={
            rows.length === 0 ? "List the rigs you own" : "Add rigs, or ask"
          }
          starters={
            rows.length === 0
              ? ["Help me add my rigs"]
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
