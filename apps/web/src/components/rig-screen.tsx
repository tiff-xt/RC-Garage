"use client";

import {
  countPacks,
  isRetired,
  partLabel,
  selectBatteries,
  selectProfile,
  type Component,
  type Item,
  type VehicleType,
} from "@rc-fleets/core";
import {
  Badge,
  Button,
  Card,
  cn,
  Dialog,
  DisplayHeading,
  SectionHeading,
} from "@rc-fleets/ui";
import {
  IconArrowLeft,
  IconCopy,
  IconFlag,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { formatDate, formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { FormStatusState } from "@/lib/forms";
import { deletePhotoFilesForVehicle } from "@/lib/photos";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";
import { BuildCardButton } from "./build-card";
import { ChatDock, ChatDockTeaser } from "./chat-dock";
import { DeleteEntryDialog, EditEntryDialog } from "./entry-dialogs";
import { FormStatus } from "./form-status";
import { GarageLoading, RigNotFound } from "./garage-states";
import { HistoryList, type ListedEntry } from "./history-list";
import { RigCostCard } from "./rig-cost";
import { RigFormFields } from "./rig-form";
import { RigGallery } from "./rig-gallery";
import { ShareRig } from "./share-rig";
import { KeepReplacedCheckbox } from "./keep-checkbox";
import { SpareRow } from "./spares";
import { AddEntryForm, InstallPartForm, LogRunForm } from "./rig-forms";
import { RigReminders } from "./rig-reminders";
import { RigSetups } from "./rig-setups";
import { RigTodos } from "./rig-todos";

const logTabs = [
  { id: "run", label: "Run" },
  { id: "install", label: "Part" },
  { id: "entry", label: "Work or note" },
] as const;
type LogTab = (typeof logTabs)[number]["id"];

/**
 * The log forms behind tabs. Every form stays mounted, so switching tabs
 * never loses what was typed. Arrow keys move between tabs, as the tab
 * pattern expects.
 */
function LogTabs({
  vehicleId,
  vehicleType,
  initialTab,
  batteries,
}: {
  vehicleId: string;
  vehicleType: VehicleType;
  initialTab: LogTab;
  batteries: Item[];
}) {
  const [active, setActive] = useState<LogTab>(initialTab);
  const baseId = useId();
  const tabRefs = useRef(new Map<LogTab, HTMLButtonElement>());

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = logTabs.findIndex((tab) => tab.id === active);
    const step = event.key === "ArrowRight" ? 1 : logTabs.length - 1;
    const next = logTabs[(index + step) % logTabs.length]?.id ?? active;
    setActive(next);
    tabRefs.current.get(next)?.focus();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* The key handler sits on the tablist, which is the pattern's own container. */}
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
      <div
        role="tablist"
        aria-label="What to log"
        onKeyDown={handleKeyDown}
        className="grid grid-cols-3 gap-1 rounded-full bg-surface-raised p-1"
      >
        {logTabs.map((tab) => (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) tabRefs.current.set(tab.id, node);
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`${baseId}-panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => {
              setActive(tab.id);
            }}
            className={cn(
              "min-h-11 rounded-full px-3 text-[0.9375rem] font-semibold text-fg-muted transition-colors",
              active === tab.id && "bg-surface text-fg shadow-card",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {logTabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={active !== tab.id}
        >
          {tab.id === "run" ? (
            <LogRunForm
              vehicleId={vehicleId}
              vehicleType={vehicleType}
              batteries={batteries}
            />
          ) : tab.id === "install" ? (
            <InstallPartForm vehicleId={vehicleId} vehicleType={vehicleType} />
          ) : (
            <AddEntryForm vehicleId={vehicleId} />
          )}
        </div>
      ))}
    </div>
  );
}

export interface RigScreenProps {
  vehicleId: string;
  /** Whether the assistant is switched on for this deployment. */
  assistantEnabled?: boolean;
}

export function RigScreen({ vehicleId, assistantEnabled }: RigScreenProps) {
  const garage = useGarage();
  const router = useRouter();
  const [editing, setEditing] = useState<ListedEntry | null>(null);
  const [deleting, setDeleting] = useState<ListedEntry | null>(null);
  const [removingPart, setRemovingPart] = useState<Component | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pickingSpare, setPickingSpare] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [keepReplaced, setKeepReplaced] = useState(false);
  const [editingRig, setEditingRig] = useState(false);
  // Which tab the log dialog opens on, or null while it is closed.
  const [logging, setLogging] = useState<LogTab | null>(null);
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
  const latest = history[0];
  // With the assistant on, a chat dock sits along the bottom of the page.
  // It needs an account, because a guest's garage never leaves the browser.
  const hasDock = Boolean(assistantEnabled) && garage.mode === "account";

  const spares = garage.data.items.filter((item) => item.kind === "spare");

  async function handleRemovePart(component: Component, keep: boolean) {
    const event = await garageService().removePart({
      vehicleId,
      componentId: component.id,
      keep,
    });
    setRemovingPart(null);
    setPartsStatus({
      tone: "success",
      message: keep
        ? `Logged: ${event.summary}. It is in the parts bin.`
        : `Logged: ${event.summary}.`,
    });
  }

  async function handleFitSpare(spare: Item) {
    const event = await garageService().fitSpare({
      itemId: spare.id,
      vehicleId,
      keepReplaced,
    });
    setPickingSpare(false);
    setKeepReplaced(false);
    setPartsStatus({ tone: "success", message: `Logged: ${event.summary}.` });
  }

  async function handleDuplicate() {
    const copy = await garageService().duplicateVehicle({ vehicleId });
    setDuplicating(false);
    router.push(`/garage/${copy.id}`);
  }

  async function handleDeleteRig() {
    // Stored photo files are not covered by the database delete, so clear
    // them first. Guests have none, and this then does nothing.
    if (garage?.mode === "account") await deletePhotoFilesForVehicle(vehicleId);
    await garageService().deleteVehicle(vehicleId);
    router.push("/garage");
  }

  return (
    // Bottom padding leaves room for the chat dock or the Log button.
    <div className="flex flex-col gap-6 pb-20">
      <Link
        href="/garage"
        className="inline-flex min-h-11 items-center gap-1.5 self-start font-medium text-secondary hover:underline"
      >
        <IconArrowLeft aria-hidden className="size-5" />
        Garage
      </Link>

      {/* The rig's nameplate */}
      <div
        className={cn(
          "relative overflow-hidden rounded-card border bg-surface",
          // A sold rig trades the hazard stripe for a plain, quiet frame.
          vehicle.soldOn
            ? "border-dashed border-border-strong"
            : "border-border shadow-card",
        )}
      >
        {vehicle.soldOn ? null : <div aria-hidden className="hazard h-1.5" />}
        <TypeIcon
          aria-hidden
          stroke={1}
          className="pointer-events-none absolute right-4 -bottom-6 size-56 text-fg opacity-[0.05]"
        />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-fg-muted">
                <TypeIcon aria-hidden className="size-5" />
                <span>
                  {vehicleTypeLabels[vehicle.type]}
                  {makeModel ? `, ${makeModel}` : ""}
                </span>
                {vehicle.soldOn ? <Badge>Sold</Badge> : null}
              </p>
              <DisplayHeading className="text-5xl break-words sm:text-7xl">
                {vehicle.name}
              </DisplayHeading>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* A guest's rigs live in their browser, so there is nothing
                  on the server to share. */}
              {garage.mode === "account" ? (
                <ShareRig vehicleId={vehicle.id} vehicleName={vehicle.name} />
              ) : null}
              {vehicle.soldOn ? null : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLogging("run");
                  }}
                >
                  <IconFlag aria-hidden className="size-5" />
                  Log a run
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingRig(true);
                }}
              >
                <IconPencil aria-hidden className="size-5" />
                Edit
              </Button>
              <BuildCardButton
                profile={profile}
                withPhoto={garage.mode === "account"}
              />
              <Button
                variant="ghost"
                className="w-11 rounded-full px-0"
                aria-label={`Duplicate ${vehicle.name}`}
                onClick={() => {
                  setDuplicating(true);
                }}
              >
                <IconCopy aria-hidden className="size-5" />
              </Button>
              <Button
                variant="ghost"
                className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                aria-label={`Delete ${vehicle.name}`}
                onClick={() => {
                  setConfirmingDelete(true);
                }}
              >
                <IconTrash aria-hidden className="size-5" />
              </Button>
            </div>
          </div>
          {vehicle.soldOn ? (
            <p className="rounded-control bg-surface-raised/60 px-4 py-3">
              <span className="font-semibold">
                Sold on{" "}
                <time dateTime={vehicle.soldOn}>
                  {formatDay(vehicle.soldOn)}
                </time>
                .
              </span>{" "}
              Its history is kept as a record, and you can still edit it. To
              bring it back into your garage, clear the sell date in Edit.
            </p>
          ) : null}
          {vehicle.notes ? (
            <p className="max-w-prose whitespace-pre-wrap text-fg-muted">
              {vehicle.notes}
            </p>
          ) : null}
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <div>
              <dt className="text-sm text-fg-muted">Parts fitted</dt>
              <dd className="text-lg font-semibold">{components.length}</dd>
            </div>
            <div>
              <dt className="text-sm text-fg-muted">Packs run</dt>
              <dd className="text-lg font-semibold">{countPacks(history)}</dd>
            </div>
            <div>
              <dt className="text-sm text-fg-muted">Log entries</dt>
              <dd className="text-lg font-semibold">{history.length}</dd>
            </div>
            {vehicle.purchasedOn ? (
              <div>
                <dt className="text-sm text-fg-muted">Bought</dt>
                <dd className="text-lg font-semibold">
                  <time dateTime={vehicle.purchasedOn}>
                    {formatDay(vehicle.purchasedOn)}
                  </time>
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-sm text-fg-muted">Last change</dt>
              <dd className="text-lg font-semibold">
                {latest ? (
                  <time dateTime={latest.occurredAt}>
                    {formatDate(latest.occurredAt)}
                  </time>
                ) : (
                  "None yet"
                )}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
        <div className="flex flex-col gap-6">
          <RigGallery vehicleId={vehicle.id} vehicleName={vehicle.name} />
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionHeading>Current parts</SectionHeading>
              {spares.length > 0 && !vehicle.soldOn ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPickingSpare(true);
                  }}
                >
                  From parts bin
                </Button>
              ) : null}
            </div>
            {components.length === 0 ? (
              <p className="text-fg-muted">
                {hasDock
                  ? "Nothing fitted yet. Tell the assistant below what you installed, or tap the plus to add it by hand."
                  : assistantEnabled
                    ? "Nothing fitted yet. Tap the plus below to add a part."
                    : "Nothing fitted yet. Use Log something to add a part."}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {components.map((component) => (
                  <li
                    key={component.id}
                    className="flex items-center justify-between gap-3 rounded-control bg-surface-raised/60 py-2 pr-1.5 pl-4"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
                        {component.slot}
                      </span>
                      <span className="font-semibold break-words">
                        {partLabel(component)}
                      </span>
                      <span className="text-sm text-fg-muted">
                        Since{" "}
                        <time dateTime={component.installedAt}>
                          {formatDate(component.installedAt)}
                        </time>
                        {component.price === null
                          ? ""
                          : `, ${formatMoney(component.price)}`}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      className="w-11 shrink-0 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                      aria-label={`Remove ${partLabel(component)}`}
                      onClick={() => {
                        setRemovingPart(component);
                      }}
                    >
                      <IconTrash aria-hidden className="size-5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <FormStatus status={partsStatus} />
          </Card>

          {vehicle.soldOn ? null : (
            <RigReminders vehicle={vehicle} history={history} />
          )}
          <RigTodos vehicle={vehicle} />
          <RigCostCard vehicle={vehicle} components={garage.data.components} />

          <Card className="flex flex-col gap-4">
            <SectionHeading>Specs</SectionHeading>
            {specs.length === 0 ? (
              <p className="text-fg-muted">
                No specs recorded. Use Edit to add some.
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-2">
                {specs.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex min-w-0 flex-col rounded-control bg-surface-raised/60 px-4 py-2.5"
                  >
                    <dt className="text-sm break-words text-fg-muted">
                      {label}
                    </dt>
                    <dd className="font-semibold break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>
          <RigSetups vehicle={vehicle} />
        </div>

        <Card className="flex flex-col gap-6">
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
      </div>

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
      {/*
        Logging is the thing people come to this page to do, so the way to
        do it floats at the bottom and is always in reach, above the tab bar
        on phones: the chat dock, or a plain button where there is no chat.
      */}
      {hasDock ? (
        <ChatDock
          vehicleId={vehicle.id}
          vehicleName={vehicle.name}
          onLogByHand={() => {
            setLogging("install");
          }}
        />
      ) : assistantEnabled && garage.mode === "guest" ? (
        <ChatDockTeaser
          onLogByHand={() => {
            setLogging("install");
          }}
        />
      ) : (
        <Button
          size="lg"
          className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 rounded-full shadow-card sm:right-6 sm:bottom-6"
          onClick={() => {
            setLogging("install");
          }}
        >
          <IconPlus aria-hidden className="size-5" />
          Log something
        </Button>
      )}
      <Dialog
        open={logging !== null}
        onClose={() => {
          setLogging(null);
        }}
        title={`Log on ${vehicle.name}`}
      >
        {/* Keyed so that each opening starts on the tab that was asked for. */}
        <LogTabs
          key={logging ?? "closed"}
          vehicleId={vehicle.id}
          vehicleType={vehicle.type}
          initialTab={logging ?? "install"}
          batteries={selectBatteries(garage.data.items, garage.ownerId).filter(
            (battery) => !isRetired(battery),
          )}
        />
      </Dialog>
      <Dialog
        open={editingRig}
        onClose={() => {
          setEditingRig(false);
        }}
        title={`Edit ${vehicle.name}`}
      >
        <RigFormFields
          vehicle={vehicle}
          ownerId={garage.ownerId}
          onCancel={() => {
            setEditingRig(false);
          }}
          onSaved={() => {
            setEditingRig(false);
            setHistoryStatus({ tone: "success", message: "Changes saved." });
          }}
        />
      </Dialog>
      <Dialog
        open={removingPart !== null}
        onClose={() => {
          setRemovingPart(null);
        }}
        title={
          removingPart ? `Remove ${partLabel(removingPart)}?` : "Remove part?"
        }
      >
        <p>
          It comes off this rig&rsquo;s current parts, and the removal is added
          to the history with today&rsquo;s date. That history entry cannot be
          deleted.
        </p>
        <p>
          Keep it in the parts bin if it still works, and you can fit it to
          another rig later.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="confirm"
            onClick={() => {
              if (removingPart) void handleRemovePart(removingPart, true);
            }}
          >
            Remove and keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (removingPart) void handleRemovePart(removingPart, false);
            }}
          >
            Remove part
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setRemovingPart(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={pickingSpare}
        onClose={() => {
          setPickingSpare(false);
        }}
        title={`Fit a spare to ${vehicle.name}`}
      >
        <p className="text-fg-muted">
          A spare replaces this rig&rsquo;s current part of the same kind, if it
          has one.
        </p>
        <KeepReplacedCheckbox
          checked={keepReplaced}
          onChange={setKeepReplaced}
        />
        <ul className="flex flex-col gap-2">
          {spares.map((spare) => (
            <SpareRow
              key={spare.id}
              spare={spare}
              onFit={() => void handleFitSpare(spare)}
            />
          ))}
        </ul>
      </Dialog>
      <Dialog
        open={duplicating}
        onClose={() => {
          setDuplicating(false);
        }}
        title={`Duplicate ${vehicle.name}?`}
      >
        <p>
          This adds a second rig like this one, for when you own more than one
          of the same build. The copy gets the type, make, model, notes, specs,
          setups, reminders and the parts fitted now.
        </p>
        <p>
          It starts with a clean history, and without the photos, to-dos, dates
          and prices, which belong to this rig.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="confirm" onClick={() => void handleDuplicate()}>
            Duplicate rig
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setDuplicating(false);
            }}
          >
            Cancel
          </Button>
        </div>
      </Dialog>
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
