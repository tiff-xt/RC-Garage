import { rigCost, type Component, type Vehicle } from "@rc-fleets/core";
import { Card, SectionHeading } from "@rc-fleets/ui";
import { formatMoney } from "@/lib/money";

/**
 * What the rig has cost, from the prices entered on it and on its parts.
 * Shown only once at least one price exists.
 */
export function RigCostCard({
  vehicle,
  components,
}: {
  vehicle: Vehicle;
  /** Every part in the garage. Removed parts still count as money spent. */
  components: Component[];
}) {
  const cost = rigCost(vehicle, components);
  if (cost.empty) return null;

  const rows: { label: string; value: string; strong?: boolean }[] = [];
  if (vehicle.purchasePrice !== null) {
    rows.push({
      label: "Bought for",
      value: formatMoney(vehicle.purchasePrice),
    });
  }
  if (cost.pricedParts > 0) {
    rows.push({
      label: cost.pricedParts === 1 ? "1 part" : `${cost.pricedParts} parts`,
      value: formatMoney(cost.parts),
    });
  }
  rows.push({
    label: "Total spent",
    value: formatMoney(cost.total),
    strong: true,
  });
  if (vehicle.soldPrice !== null && cost.net !== null) {
    rows.push({ label: "Sold for", value: formatMoney(vehicle.soldPrice) });
    rows.push(
      cost.net >= 0
        ? { label: "Net cost", value: formatMoney(cost.net), strong: true }
        : {
            label: "Came out ahead by",
            value: formatMoney(-cost.net),
            strong: true,
          },
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionHeading>Cost</SectionHeading>
      <dl className="flex flex-col border-t border-border">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-b border-border py-1.5 text-sm"
          >
            <dt className={row.strong ? "font-semibold" : "text-fg-muted"}>
              {row.label}
            </dt>
            <dd
              className={
                row.strong ? "text-base font-semibold" : "font-semibold"
              }
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {cost.unpricedParts > 0 ? (
        <p className="text-sm text-fg-muted">
          {cost.unpricedParts === 1
            ? "1 part has no price, so it is not counted."
            : `${cost.unpricedParts} parts have no price, so they are not counted.`}
        </p>
      ) : null}
    </Card>
  );
}
