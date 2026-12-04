"use client";

import {
  batterySpec,
  isRetired,
  partLabel,
  type BatterySortKey,
  type Item,
  type SortOrder,
  type SpareSortKey,
} from "@rc-fleets/core";
import { Badge, Button, cn, toast } from "@rc-fleets/ui";
import {
  IconArrowDown,
  IconArrowUp,
  IconPencil,
  IconPlus,
  IconTool,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { formatDate, formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { garageService } from "@/lib/use-garage";

/*
 * The Gear page's tables. They are built to show as much as possible per
 * screen: one line per item, small type, numbers in columns that line up.
 * On a phone the less important columns drop away and their contents move
 * under the name, so nothing is lost and nothing scrolls sideways.
 */

// The frame around a table: a white panel like the cards elsewhere, so the
// rows read as one object and not as loose lines on the page.
const frameClass =
  "overflow-hidden rounded-card border border-border bg-surface shadow-card";
const tableClass = "w-full border-collapse text-sm";
const thClass =
  "border-b border-border bg-surface-raised/60 px-2 py-1.5 text-left text-xs font-semibold text-fg-muted first:pl-4 last:pr-3";
const tdClass =
  "border-b border-border px-2 py-1.5 align-middle first:pl-4 last:pr-3 group-last:border-b-0";
const rowClass = "group transition-colors hover:bg-surface-raised/40";
const numeric = "text-right tabular-nums";

/** A column heading that sorts by its column, and flips the order on a second press. */
function SortableTh<Key extends string>({
  column,
  order,
  onSort,
  className,
  children,
}: {
  column: Key;
  order: SortOrder<Key>;
  onSort: (order: SortOrder<Key>) => void;
  className?: string;
  children: ReactNode;
}) {
  const active = order.by === column;
  const Arrow = active && order.descending ? IconArrowDown : IconArrowUp;
  return (
    <th
      scope="col"
      aria-sort={
        active ? (order.descending ? "descending" : "ascending") : undefined
      }
      className={cn(thClass, className)}
    >
      <button
        type="button"
        onClick={() => {
          onSort({ by: column, descending: active && !order.descending });
        }}
        className={cn(
          "-mx-1.5 inline-flex min-h-7 items-center gap-1 rounded-control px-1.5 hover:bg-surface-raised hover:text-fg",
          active && "text-fg",
        )}
      >
        {children}
        <Arrow aria-hidden className={cn("size-3.5", !active && "opacity-0")} />
      </button>
    </th>
  );
}

const cyclesLabel = (cycles: number) =>
  cycles === 1 ? "1 cycle" : `${cycles} cycles`;

/** Marks a cell with nothing recorded, so an empty column is not a blank gap. */
function Blank() {
  return (
    <>
      <span aria-hidden className="text-fg-muted">
        &ndash;
      </span>
      <span className="sr-only">Not recorded</span>
    </>
  );
}

/** A day as a short date, or the blank mark. */
function Day({ day }: { day: string | null }) {
  return day ? <time dateTime={day}>{formatDay(day)}</time> : <Blank />;
}

export function BatteryTable({
  batteries,
  order,
  onSort,
  onEdit,
}: {
  batteries: Item[];
  order: SortOrder<BatterySortKey>;
  onSort: (order: SortOrder<BatterySortKey>) => void;
  onEdit: (battery: Item) => void;
}) {
  const sortProps = { order, onSort };
  return (
    <div className={frameClass}>
      <table className={tableClass}>
        <caption className="sr-only">
          Batteries. Column headings sort the table.
        </caption>
        <thead>
          <tr>
            <SortableTh column="name" {...sortProps}>
              Name
            </SortableTh>
            <SortableTh column="size" className="max-md:hidden" {...sortProps}>
              Size
            </SortableTh>
            <SortableTh
              column="connector"
              className="max-lg:hidden"
              {...sortProps}
            >
              Plug
            </SortableTh>
            <SortableTh column="resistance" className={numeric} {...sortProps}>
              <abbr
                title="Internal resistance, milliohms per cell"
                className="no-underline"
              >
                IR mΩ
              </abbr>
            </SortableTh>
            <SortableTh column="cycles" className={numeric} {...sortProps}>
              Cycles
            </SortableTh>
            <SortableTh
              column="lastUsed"
              className="max-md:hidden"
              {...sortProps}
            >
              Last used
            </SortableTh>
            <SortableTh
              column="bought"
              className="max-lg:hidden"
              {...sortProps}
            >
              Bought
            </SortableTh>
            <SortableTh
              column="price"
              className={cn(numeric, "max-xl:hidden")}
              {...sortProps}
            >
              Price
            </SortableTh>
            <th scope="col" className={thClass}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {batteries.map((battery) => {
            const retired = isRetired(battery);
            const spec = batterySpec(battery);
            // What the hidden columns hold, for the line under the name.
            const small = [spec, battery.connector].filter(Boolean).join(", ");
            return (
              <tr
                key={battery.id}
                className={cn(rowClass, retired && "text-fg-muted")}
              >
                <th
                  scope="row"
                  className={cn(tdClass, "text-left font-normal")}
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold break-words">
                      {battery.name}
                    </span>
                    {retired ? <Badge>Retired</Badge> : null}
                  </span>
                  {small ? (
                    <span className="block text-xs text-fg-muted md:hidden">
                      {small}
                    </span>
                  ) : null}
                  {battery.brand || battery.notes ? (
                    <span className="line-clamp-1 text-xs break-words text-fg-muted">
                      {[battery.brand, battery.notes]
                        .filter(Boolean)
                        .join(". ")}
                    </span>
                  ) : null}
                </th>
                <td className={cn(tdClass, "whitespace-nowrap max-md:hidden")}>
                  {spec || <Blank />}
                </td>
                <td className={cn(tdClass, "whitespace-nowrap max-lg:hidden")}>
                  {battery.connector || <Blank />}
                </td>
                <td className={cn(tdClass, numeric)}>
                  {battery.internalResistance === null ? (
                    <Blank />
                  ) : (
                    <span
                      title={
                        battery.irMeasuredOn
                          ? `Measured ${formatDay(battery.irMeasuredOn)}`
                          : undefined
                      }
                    >
                      {Number(battery.internalResistance.toFixed(2))}
                    </span>
                  )}
                </td>
                <td className={cn(tdClass, numeric, "font-semibold")}>
                  {battery.cycles}
                </td>
                <td className={cn(tdClass, "whitespace-nowrap max-md:hidden")}>
                  <Day day={battery.lastUsedOn} />
                </td>
                <td className={cn(tdClass, "whitespace-nowrap max-lg:hidden")}>
                  <Day day={battery.purchasedOn} />
                </td>
                <td className={cn(tdClass, numeric, "max-xl:hidden")}>
                  {battery.price === null ? (
                    <Blank />
                  ) : (
                    formatMoney(battery.price)
                  )}
                </td>
                <td className={cn(tdClass, "w-0 whitespace-nowrap")}>
                  <span className="flex justify-end gap-1">
                    {retired ? null : (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Add a cycle to ${battery.name}`}
                        onClick={() => {
                          void garageService()
                            .addBatteryCycle(battery.id)
                            .then((next) => {
                              toast(
                                `${next.name} is now at ${cyclesLabel(next.cycles)}.`,
                              );
                            });
                        }}
                      >
                        <IconPlus aria-hidden className="size-4" />1
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-8 px-0"
                      aria-label={`Edit ${battery.name}`}
                      onClick={() => {
                        onEdit(battery);
                      }}
                    >
                      <IconPencil aria-hidden className="size-4" />
                    </Button>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SpareTable({
  spares,
  order,
  onSort,
  onFit,
  onEdit,
}: {
  spares: Item[];
  order: SortOrder<SpareSortKey>;
  onSort: (order: SortOrder<SpareSortKey>) => void;
  onFit: (spare: Item) => void;
  onEdit: (spare: Item) => void;
}) {
  const sortProps = { order, onSort };
  return (
    <div className={frameClass}>
      <table className={tableClass}>
        <caption className="sr-only">
          Spare parts. Column headings sort the table.
        </caption>
        <thead>
          <tr>
            <SortableTh column="kind" className="max-md:hidden" {...sortProps}>
              Kind
            </SortableTh>
            <SortableTh column="part" {...sortProps}>
              Part
            </SortableTh>
            <SortableTh column="quantity" className={numeric} {...sortProps}>
              Qty
            </SortableTh>
            <SortableTh
              column="origin"
              className="max-md:hidden"
              {...sortProps}
            >
              Came off
            </SortableTh>
            <SortableTh column="price" className={numeric} {...sortProps}>
              Each
            </SortableTh>
            <SortableTh column="added" className="max-lg:hidden" {...sortProps}>
              Added
            </SortableTh>
            <th scope="col" className={thClass}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {spares.map((spare) => {
            const label = partLabel(spare);
            const kind = spare.slot ?? "part";
            return (
              <tr key={spare.id} className={rowClass}>
                <td className={cn(tdClass, "whitespace-nowrap max-md:hidden")}>
                  {kind}
                </td>
                <th
                  scope="row"
                  className={cn(tdClass, "text-left font-normal")}
                >
                  <span className="font-semibold break-words">{label}</span>
                  {spare.partNumber ? (
                    <span className="block text-xs break-all text-fg-muted">
                      <span className="sr-only">Part number </span>
                      {spare.partNumber}
                    </span>
                  ) : null}
                  <span className="block text-xs text-fg-muted md:hidden">
                    {kind}
                    {spare.origin ? `, off ${spare.origin}` : ""}
                  </span>
                </th>
                <td className={cn(tdClass, numeric, "font-semibold")}>
                  {spare.quantity}
                </td>
                <td className={cn(tdClass, "max-md:hidden")}>
                  {spare.origin ?? (
                    <span className="text-fg-muted">Bought spare</span>
                  )}
                </td>
                <td className={cn(tdClass, numeric)}>
                  {spare.price === null ? <Blank /> : formatMoney(spare.price)}
                </td>
                <td className={cn(tdClass, "whitespace-nowrap max-lg:hidden")}>
                  <time dateTime={spare.createdAt}>
                    {formatDate(spare.createdAt)}
                  </time>
                </td>
                <td className={cn(tdClass, "w-0 whitespace-nowrap")}>
                  <span className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Fit ${label}`}
                      onClick={() => {
                        onFit(spare);
                      }}
                    >
                      <IconTool aria-hidden className="size-4" />
                      Fit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-8 px-0"
                      aria-label={`Edit ${label}`}
                      onClick={() => {
                        onEdit(spare);
                      }}
                    >
                      <IconPencil aria-hidden className="size-4" />
                    </Button>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
