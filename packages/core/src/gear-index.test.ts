import { describe, expect, it } from "vitest";
import {
  cellCounts,
  filterBatteries,
  filterSpares,
  gearStats,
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
    connector: null,
    cRating: null,
    internalResistance: null,
    irMeasuredOn: null,
    purchasedOn: null,
    lastUsedOn: null,
    quantity: 1,
    partNumber: null,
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
    const by = (key: "cycles" | "size", descending: boolean) =>
      names(filterBatteries(packs, { sort: { by: key, descending } }));
    expect(by("cycles", true)).toEqual([
      "6S #2",
      "4S #1",
      "6S #10",
      "Mystery pack",
      "Old 3S",
    ]);
    expect(by("cycles", false).slice(0, 2)).toEqual(["Mystery pack", "6S #10"]);
    // Size is cells then capacity. A pack with no size goes last either way.
    expect(by("size", false)).toEqual([
      "4S #1",
      "6S #2",
      "6S #10",
      "Mystery pack",
      "Old 3S",
    ]);
    expect(by("size", true).slice(0, 4)).toEqual([
      "6S #2",
      "6S #10",
      "4S #1",
      "Mystery pack",
    ]);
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

  it("sorts by kind then name by default", () => {
    expect(names(filterSpares(spares))).toEqual([
      "Max6",
      "Stock ESC",
      "Loose bits",
      "SB-2290SG",
      "Trencher X",
    ]);
  });

  it("sorts by price either way, with unpriced spares always last", () => {
    expect(
      names(filterSpares(spares, { sort: { by: "price", descending: true } })),
    ).toEqual(["Max6", "SB-2290SG", "Trencher X", "Loose bits", "Stock ESC"]);
    expect(
      names(filterSpares(spares, { sort: { by: "price", descending: false } })),
    ).toEqual(["Trencher X", "SB-2290SG", "Max6", "Loose bits", "Stock ESC"]);
    // By part, as shown: brand first.
    expect(
      names(
        filterSpares(spares, { sort: { by: "part", descending: false } }),
      )[0],
    ).toBe("Max6");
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

describe("the newer columns", () => {
  it("sorts batteries by resistance, connector and last use, blanks last", () => {
    const packs = [
      pack("A", {
        internalResistance: 4.5,
        connector: "XT90",
        lastUsedOn: "2026-03-01",
      }),
      pack("B", { internalResistance: 2.1, connector: "EC5" }),
      pack("C", { lastUsedOn: "2026-05-01" }),
    ];
    const by = (
      key: "resistance" | "connector" | "lastUsed",
      descending: boolean,
    ) => names(filterBatteries(packs, { sort: { by: key, descending } }));
    expect(by("resistance", true)).toEqual(["A", "B", "C"]);
    expect(by("resistance", false)).toEqual(["B", "A", "C"]);
    expect(by("connector", false)).toEqual(["B", "A", "C"]);
    expect(by("lastUsed", true)).toEqual(["C", "A", "B"]);
    // The plug and the C rating are searchable.
    expect(names(filterBatteries(packs, { query: "xt90" }))).toEqual(["A"]);
    expect(
      names(
        filterBatteries([pack("D", { cells: 6, cRating: 100 })], {
          query: "100c",
        }),
      ),
    ).toEqual(["D"]);
  });

  it("sorts spares by quantity and finds them by part number", () => {
    const bits = [
      spare("Bearings", "bearings", { quantity: 12, partNumber: "AR610035" }),
      spare("Pinion", "pinion", { quantity: 2 }),
      spare("Arm", "arms"),
    ];
    expect(
      names(filterSpares(bits, { sort: { by: "quantity", descending: true } })),
    ).toEqual(["Bearings", "Pinion", "Arm"]);
    expect(names(filterSpares(bits, { query: "ar610035" }))).toEqual([
      "Bearings",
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
      spare("Y", "esc", { price: 0.1, quantity: 2 }),
      spare("Z", "esc"),
      { ...pack("Theirs", { cycles: 99 }), ownerId: "someone-else" },
    ];
    expect(gearStats(items, "o")).toEqual({
      batteriesInUse: 2,
      batteriesRetired: 1,
      cycles: 40,
      spares: 3,
      sparePieces: 4,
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
    filterBatteries(many, {
      query: "pack 4",
      sort: { by: "cycles", descending: true },
    });
    filterSpares(many, {
      query: "spare",
      sort: { by: "price", descending: true },
    });
    gearStats(many, "o");
    // A loose limit: it is there to catch work that grows with the square of
    // the list, not to time a shared build machine, which can be several
    // times slower than a laptop.
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
