import { z } from "zod";
import { vehicleTypeSchema } from "./schemas";

/*
 * Importing rigs from a person's own list: a spreadsheet, a document or
 * pasted text. A model reads the list and proposes rigs; nothing is saved
 * until the person has reviewed them. The checks here are what keep that
 * honest: every value a proposed rig carries is looked for in the text the
 * person gave, and anything that is not there is pointed out.
 */

/** The most text one import reads, in characters. */
export const MAX_IMPORT_CHARS = 12_000;
/** The most rigs one import proposes. */
export const MAX_IMPORT_RIGS = 40;

const short = (max: number) => z.string().trim().min(1).max(max);

export const importedPartSchema = z.object({
  /** What kind of part it is: motor, ESC, servo and so on. */
  slot: short(60),
  name: short(120),
  brand: z.string().trim().max(80).optional(),
});
export type ImportedPart = z.infer<typeof importedPartSchema>;

export const importedRigSchema = z.object({
  name: short(80),
  type: vehicleTypeSchema,
  make: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(2000).optional(),
  purchasedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  purchasePrice: z.number().min(0).max(1_000_000).optional(),
  specs: z
    .array(z.object({ name: short(60), value: short(120) }))
    .max(12)
    .default([]),
  parts: z.array(importedPartSchema).max(15).default([]),
});
export type ImportedRig = z.infer<typeof importedRigSchema>;

/** A proposed rig with what the person should look at before adding it. */
export interface CheckedRig extends ImportedRig {
  /** Values that could not be found in the person's text, in plain words. */
  unverified: string[];
  /** A rig of this name is already in the garage. */
  duplicate: boolean;
}

/** Letters and digits only, lower case, so spacing and punctuation do not matter. */
function plain(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * True when a value appears in the source. The whole value is tried first.
 * Failing that, every word of two or more characters must appear, which
 * allows for a list that says "Max6 by Hobbywing" where the rig says
 * "Hobbywing Max6".
 */
function appears(value: string, source: string): boolean {
  const whole = plain(value);
  if (whole === "") return true;
  if (source.includes(whole)) return true;
  const words = value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 2);
  return words.length > 0 && words.every((word) => source.includes(word));
}

/**
 * Checks proposed rigs against the text they were read from and the rigs
 * already in the garage. Rigs with no name in the text are dropped: a rig
 * the list never mentions is an invention, not a reading.
 */
export function checkImportedRigs(
  sourceText: string,
  rigs: readonly ImportedRig[],
  existingNames: readonly string[] = [],
): CheckedRig[] {
  const source = plain(sourceText);
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));
  const checked: CheckedRig[] = [];
  const seen = new Set<string>();

  for (const rig of rigs.slice(0, MAX_IMPORT_RIGS)) {
    const named =
      appears(rig.name, source) ||
      (rig.model !== undefined && appears(rig.model, source));
    if (!named) continue;
    // The same row read twice is one rig.
    const key = `${rig.name.toLowerCase()}|${(rig.model ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const unverified: string[] = [];
    const look = (label: string, value: string | undefined) => {
      if (value && !appears(value, source)) {
        unverified.push(`${label} "${value}"`);
      }
    };
    look("name", rig.name);
    look("make", rig.make);
    look("model", rig.model);
    for (const part of rig.parts) {
      look(part.slot, [part.brand, part.name].filter(Boolean).join(" "));
    }
    for (const spec of rig.specs) look(spec.name, spec.value);
    if (rig.purchasePrice !== undefined) {
      // A price counts as found when its whole-dollar figure is in the text.
      const dollars = String(Math.trunc(rig.purchasePrice));
      if (!source.includes(dollars)) {
        unverified.push(`price "${String(rig.purchasePrice)}"`);
      }
    }
    if (rig.purchasedOn !== undefined) {
      const year = rig.purchasedOn.slice(0, 4);
      if (!source.includes(year)) {
        unverified.push(`purchase date "${rig.purchasedOn}"`);
      }
    }

    checked.push({
      ...rig,
      unverified,
      duplicate: taken.has(rig.name.trim().toLowerCase()),
    });
  }
  return checked;
}

/** Rows of a spreadsheet as tab-separated text, with empty rows left out. */
export function sheetToText(
  rows: readonly (readonly unknown[])[],
  sheetName?: string,
): string {
  const lines = rows
    .map((row) =>
      row
        .map((cell) =>
          cell === null || cell === undefined
            ? ""
            : cell instanceof Date
              ? cell.toISOString().slice(0, 10)
              : // Cells are text, numbers or true/false.
                String(cell as string | number | boolean)
                  .replace(/\s+/g, " ")
                  .trim(),
        )
        .join("\t")
        .replace(/\t+$/, ""),
    )
    .filter((line) => line.trim() !== "");
  if (lines.length === 0) return "";
  return `${sheetName ? `Sheet: ${sheetName}\n` : ""}${lines.join("\n")}`;
}

/** Cuts text to the import limit at a line break, and says if it had to. */
export function fitImportText(text: string): {
  text: string;
  truncated: boolean;
} {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  if (clean.length <= MAX_IMPORT_CHARS)
    return { text: clean, truncated: false };
  const cut = clean.slice(0, MAX_IMPORT_CHARS);
  const lastBreak = cut.lastIndexOf("\n");
  return {
    text: lastBreak > MAX_IMPORT_CHARS / 2 ? cut.slice(0, lastBreak) : cut,
    truncated: true,
  };
}
