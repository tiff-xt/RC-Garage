import { vehicleTypeSchema, type VehicleType } from "../schemas";
import stockModelData from "./stock-models.json";
import type { Suggestion } from "./types";

/*
 * Popular ready-to-run models and the parts they leave the factory with,
 * so a new rig can start with its stock parts filled in.
 *
 * Every part here was read off the maker's own product page, or the page
 * of the maker's own shop, in December 2026; `source` says which page. Makers revise their
 * models, so each entry names the version it describes, and the form shows
 * the parts as a suggestion to untick or edit, never as fact about the
 * person's own rig.
 *
 * The list itself is in stock-models.json, so that the monthly check in
 * scripts/check-stock-models.mjs can read it without building anything.
 *
 * Rules for adding a model:
 * - Only list a part the maker's page names. Leave out anything you would
 *   have to guess, and anything that differs between versions still on
 *   sale. A short true list beats a long doubtful one.
 * - `slot` must be a part kind from part-kinds.ts for that type of rig.
 *   The tests check this.
 * - Keep the list in alphabetical order by make, then model.
 */

export interface StockPart {
  /** The part kind, as stored. Lower case, from part-kinds.ts. */
  slot: string;
  name: string;
  /** Left out where the maker's page does not name who makes the part. */
  brand?: string;
}

export interface StockModel {
  make: string;
  model: string;
  type: VehicleType;
  /** Other things people type for it, such as "Slash 4x4" or "SCX10.3". */
  aliases: readonly string[];
  /** Which version the parts describe, in plain words. */
  version: string;
  parts: readonly StockPart[];
  /** The maker's page the parts were read from. */
  source: string;
}

export const stockModels: readonly StockModel[] = stockModelData.map(
  (model) => ({ ...model, type: vehicleTypeSchema.parse(model.type) }),
);

/** "Traxxas Slash 4X4 VXL": how a model is shown and searched. */
export function stockModelLabel(model: StockModel): string {
  return `${model.make} ${model.model}`;
}

/** Every model as a suggestion, for the "find your model" field. */
export function stockModelSuggestions(): Suggestion[] {
  return stockModels.map((model) => ({
    value: stockModelLabel(model),
    aliases: model.aliases,
    note:
      model.parts.length === 1
        ? "1 stock part"
        : `${String(model.parts.length)} stock parts`,
  }));
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** The model whose full name was typed or picked, if it is one we know. */
export function findStockModel(text: string): StockModel | null {
  const wanted = squash(text);
  if (!wanted) return null;
  return (
    stockModels.find((model) => squash(stockModelLabel(model)) === wanted) ??
    null
  );
}
