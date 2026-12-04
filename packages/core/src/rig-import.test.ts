import { describe, expect, it } from "vitest";
import {
  checkImportedRigs,
  fitImportText,
  importedRigSchema,
  MAX_IMPORT_CHARS,
  sheetToText,
} from "./rig-import";

const sheet = `Name\tModel\tMotor\tESC\tNotes
Big Red\tArrma Kraton 6S EXB\tHobbywing 4985 1650kv\tMax6\tbought 2024, $570
Crawler\tTRX-4 Bronco\tHoly Stone 540\t\t`;

const rig = (over: object) =>
  importedRigSchema.parse({ name: "Big Red", type: "truck", ...over });

describe("checking imported rigs", () => {
  it("passes values that are in the text, however they are spaced or ordered", () => {
    const [checked] = checkImportedRigs(sheet, [
      rig({
        make: "Arrma",
        model: "Kraton 6S EXB",
        purchasePrice: 570,
        purchasedOn: "2024-01-01",
        parts: [
          { slot: "motor", brand: "Hobbywing", name: "4985 1650KV" },
          { slot: "esc", name: "Max 6" },
        ],
      }),
    ]);
    expect(checked?.unverified).toEqual([]);
    expect(checked?.duplicate).toBe(false);
  });

  it("points out anything that is not in the text", () => {
    const [checked] = checkImportedRigs(sheet, [
      rig({
        make: "Traxxas",
        purchasePrice: 999,
        parts: [{ slot: "servo", brand: "Savox", name: "SB-2290SG" }],
        specs: [{ name: "Pinion", value: "16T" }],
      }),
    ]);
    expect(checked?.unverified).toEqual([
      'make "Traxxas"',
      'servo "Savox SB-2290SG"',
      'Pinion "16T"',
      'price "999"',
    ]);
  });

  it("drops a rig the text never mentions, and a row read twice", () => {
    const checked = checkImportedRigs(sheet, [
      rig({}),
      rig({}),
      rig({ name: "Phantom Racer", model: "Made Up 9000" }),
    ]);
    expect(checked.map((entry) => entry.name)).toEqual(["Big Red"]);
  });

  it("marks rigs already in the garage, whatever the capitals", () => {
    const [checked] = checkImportedRigs(sheet, [rig({})], ["big red "]);
    expect(checked?.duplicate).toBe(true);
  });
});

describe("turning a list into text", () => {
  it("joins cells with tabs and leaves out empty rows", () => {
    expect(
      sheetToText(
        [
          ["Name", "Motor", null],
          [null, null, null],
          ["Big  Red", 1650, new Date(Date.UTC(2024, 0, 5))],
        ],
        "Fleet",
      ),
    ).toBe("Sheet: Fleet\nName\tMotor\nBig Red\t1650\t2024-01-05");
    expect(sheetToText([[null]])).toBe("");
  });

  it("cuts long text at a line break and says so", () => {
    const line = `${"x".repeat(99)}\n`;
    const long = line.repeat(200);
    const fitted = fitImportText(long);
    expect(fitted.truncated).toBe(true);
    expect(fitted.text.length).toBeLessThanOrEqual(MAX_IMPORT_CHARS);
    expect(fitted.text.endsWith("x")).toBe(true);
    expect(fitImportText(" short ")).toEqual({
      text: "short",
      truncated: false,
    });
  });
});
