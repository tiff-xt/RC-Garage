import { describe, expect, it } from "vitest";
import {
  findStockModel,
  partKinds,
  stockModelLabel,
  stockModels,
  stockModelSuggestions,
} from "./catalog";
import { firstSteps, firstStepsDone } from "./first-steps";
import { presetSchedule, reminderPresets } from "./reminder-presets";
import {
  addReminderInputSchema,
  installPartInputSchema,
  vehicleTypes,
} from "./schemas";

const id = "00000000-0000-4000-8000-000000000001";

describe("stock models", () => {
  it("lists each model once, in order by make and model", () => {
    const labels = stockModels.map(stockModelLabel);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toEqual(
      [...labels].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)),
    );
    // Enough to be useful: the popular Traxxas and Arrma rigs at least.
    expect(labels.length).toBeGreaterThanOrEqual(75);
    for (const wanted of [
      "Traxxas XRT",
      "Arrma Kraton 6S BLX",
      "Arrma Kraton 8S BLX",
      "Arrma Typhon 6S BLX",
      "Arrma Typhon 223S BLX",
      "Arrma Outcast 8S BLX",
    ]) {
      expect(labels, wanted).toContain(wanted);
    }
  });

  it("only uses part kinds that exist for that kind of rig", () => {
    for (const model of stockModels) {
      const slots = model.parts.map((part) => part.slot);
      expect(new Set(slots).size, `${model.model} repeats a part`).toBe(
        slots.length,
      );
      for (const part of model.parts) {
        const kind = partKinds.find((known) => known.slot === part.slot);
        expect(
          kind,
          `${model.model}: unknown part kind ${part.slot}`,
        ).toBeDefined();
        expect(kind?.types, `${model.model}: ${part.slot}`).toContain(
          model.type,
        );
      }
    }
  });

  it("gives every model parts that can be saved, a version and a source", () => {
    for (const model of stockModels) {
      expect(model.parts.length).toBeGreaterThan(0);
      expect(model.version.length).toBeGreaterThan(5);
      expect(model.source).toMatch(/^https:\/\//);
      for (const part of model.parts) {
        expect(() =>
          installPartInputSchema.parse({ vehicleId: id, ...part }),
        ).not.toThrow();
      }
    }
  });

  it("finds a model by its full name however it is typed", () => {
    expect(findStockModel("traxxas slash 4x4 vxl")?.model).toBe(
      "Slash 4X4 VXL",
    );
    expect(findStockModel("Arrma Kraton 6S BLX")?.make).toBe("Arrma");
    expect(findStockModel("Traxxas")).toBeNull();
    expect(findStockModel("")).toBeNull();
    expect(stockModelSuggestions()).toHaveLength(stockModels.length);
  });
});

describe("reminder presets", () => {
  it("offers a few savable reminders for every kind of rig", () => {
    for (const type of vehicleTypes) {
      const presets = reminderPresets(type);
      expect(presets.length).toBeGreaterThan(0);
      expect(presets.length).toBeLessThanOrEqual(4);
      for (const preset of presets) {
        expect(() =>
          addReminderInputSchema.parse({ vehicleId: id, ...preset }),
        ).not.toThrow();
        expect(presetSchedule(preset)).toMatch(/^every \d+ (packs|days)/);
      }
    }
  });

  it("leaves out a reminder the rig already has", () => {
    const all = reminderPresets("truck");
    const left = reminderPresets("truck", [{ title: " change diff oil " }]);
    expect(left).toHaveLength(all.length - 1);
    expect(left.map((preset) => preset.title)).not.toContain("Change diff oil");
  });
});

describe("first steps", () => {
  it("ticks each step from the rig's own record", () => {
    const fresh = firstSteps({
      vehicle: { reminders: [] },
      partCount: 0,
      packs: 0,
    });
    expect(fresh.map((step) => step.done)).toEqual([false, false, false]);
    expect(firstStepsDone(fresh)).toBe(false);

    const part = firstSteps({
      vehicle: { reminders: [] },
      partCount: 2,
      packs: 0,
    });
    expect(part.find((step) => step.id === "part")?.done).toBe(true);
    expect(firstStepsDone(part)).toBe(false);
  });
});
