import { describe, expect, it } from "vitest";
import {
  cellCounts,
  filterBatteries,
  filterSpares,
  gearStats,
  groupSparesBySlot,
  slotCounts,
} from "./gear-index";
import type { Item } from "./schemas";

let n = 0;
function item(fields: Partial<Item> & Pick<Item, "kind" | "name">): Item {
  n += 1;
  return {
    id: `i${n}`,
    ownerId: "o",
    brand: null,
    price: null,
    notes: null,
    slot: null,
    origin: null,
    cells: null,
    capacityMah: null,
    cycles: 0,
    retiredOn: null,
    createdAt: `2026-01-${String(n).padStart(2, "0")}T00:00:00.000Z`,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...fields,
  };
}
const pack = (name: string, fields: Partial<Item> = {}) =>
  item({ kind: "battery", name, ...fields });
const spare = (name: string, slot: string, fields: Partial<Item> = {}) =>
  item({ kind: "spare", name, slot, ...fields });

const names = (items: Item[]) => items.map((i) => i.name);

describe("batteries", () => {
  const packs = [
    pack("6S #2", { cells: 6, capacityMah: 5000, cycles: 41, brand: "CNHL" }),
    pack("6S #10", { cells: 6, capacityMah: 5000, cycles: 3 }),
    pack("4S #1", { cells: 4, capacityMah: 6500, cycles: 12, notes: "Puffed" }),
    pack("Old 3S", { cells: 3, cycles: 200, retiredOn: "2026-01-01" }),
    pack("Mystery pack"),
  ];

  it("sorts by name with numbers in order, and keeps retired packs last", () => {
    expect(names(filterBatteries(packs))).toEqual([
      "4S #1",
      "6S #2",
      "6S #10",
      "Mystery pack",
      "Old 3S",
    ]);
  });

  it("sorts by cycles either way, still with retired packs last", () => {
    expect(names(filterBatteries(packs, { sort: "most-cycles" }))).toEqual([
      "6S #2",
      "4S #1",
      "6S #10",
      "Mystery pack",
      "Old 3S",
    ]);
    expect(
      names(filterBatteries(packs, { sort: "fewest-cycles" })).slice(0, 2),
    ).toEqual(["Mystery pack", "6S #10"]);
    expect(names(filterBatteries(packs, { sort: "newest" }))[0]).toBe(
      "Mystery pack",
    );
  });

  it("filters by cells, by status and by words in any field", () => {
    expect(names(filterBatteries(packs, { cells: 6 }))).toEqual([
      "6S #2",
      "6S #10",
    ]);
    expect(names(filterBatteries(packs, { status: "retired" }))).toEqual([
      "Old 3S",
    ]);
    expect(filterBatteries(packs, { status: "active" })).toHaveLength(4);
    expect(names(filterBatteries(packs, { query: "cnhl" }))).toEqual(["6S #2"]);
    expect(names(filterBatteries(packs, { query: "PUFFED" }))).toEqual([
      "4S #1",
    ]);
    // Spec text is searchable, and every word must match.
    expect(names(filterBatteries(packs, { query: "5000mah #10" }))).toEqual([
      "6S #10",
    ]);
    expect(filterBatteries(packs, { query: "nothing" })).toEqual([]);
  });

  it("counts the cell sizes present, smallest first", () => {
    expect(cellCounts(packs)).toEqual([
      { cells: 3, count: 1 },
      { cells: 4, count: 1 },
      { cells: 6, count: 2 },
    ]);
  });
});

describe("spares", () => {
  const spares = [
    spare("Max6", "esc", { brand: "Hobbywing", price: 159.99 }),
    spare("Trencher X", "tires", { price: 64.99, origin: "Kraton" }),
    spare("Stock ESC", "esc"),
    spare("SB-2290SG", "servo", { brand: "Savox", price: 119.99 }),
    spare("Loose bits", "part", { slot: null }),
  ];

  it("sorts by kind then name by default, and groups that way", () => {
    const sorted = filterSpares(spares);
    expect(names(sorted)).toEqual([
      "Max6",
      "Stock ESC",
      "Loose bits",
      "SB-2290SG",
      "Trencher X",
    ]);
    expect(
      groupSparesBySlot(sorted).map((g) => [g.slot, g.spares.length]),
    ).toEqual([
      ["esc", 2],
      ["part", 1],
      ["servo", 1],
      ["tires", 1],
    ]);
  });

  it("sorts by price with unpriced spares last", () => {
    expect(names(filterSpares(spares, { sort: "price" }))).toEqual([
      "Max6",
      "SB-2290SG",
      "Trencher X",
      "Loose bits",
      "Stock ESC",
    ]);
  });

  it("filters by kind and by words, including the rig it came off", () => {
    expect(names(filterSpares(spares, { slot: "esc" }))).toEqual([
      "Max6",
      "Stock ESC",
    ]);
    expect(names(filterSpares(spares, { query: "kraton" }))).toEqual([
      "Trencher X",
    ]);
    expect(names(filterSpares(spares, { query: "savox servo" }))).toEqual([
      "SB-2290SG",
    ]);
    expect(names(filterSpares(spares, { slot: "part" }))).toEqual([
      "Loose bits",
    ]);
  });

  it("counts the kinds present", () => {
    expect(slotCounts(spares)).toEqual([
      { slot: "esc", count: 2 },
      { slot: "part", count: 1 },
      { slot: "servo", count: 1 },
      { slot: "tires", count: 1 },
    ]);
  });
});

describe("gear stats", () => {
  it("adds up packs, cycles and what the spares are worth", () => {
    const items = [
      pack("A", { cycles: 10 }),
      pack("B", { cycles: 30 }),
      pack("C", { cycles: 500, retiredOn: "2026-01-01" }),
      spare("X", "esc", { price: 0.1 }),
      spare("Y", "esc", { price: 0.2 }),
      spare("Z", "esc"),
      { ...pack("Theirs", { cycles: 99 }), ownerId: "someone-else" },
    ];
    expect(gearStats(items, "o")).toEqual({
      batteriesInUse: 2,
      batteriesRetired: 1,
      cycles: 40,
      mostCycles: 30,
      spares: 3,
      sparesValue: 0.3,
      unpricedSpares: 1,
    });
  });

  it("stays quick with a lot of gear", () => {
    const many = Array.from({ length: 5000 }, (_, i) =>
      i % 2 === 0
        ? pack(`Pack ${i}`, { cells: (i % 6) + 1, cycles: i % 300 })
        : spare(`Spare ${i}`, `kind-${i % 40}`, { price: i }),
    );
    const start = performance.now();
    filterBatteries(many, { query: "pack 4", sort: "most-cycles" });
    filterSpares(many, { query: "spare", sort: "price" });
    gearStats(many, "o");
    expect(performance.now() - start).toBeLessThan(250);
  });
});
