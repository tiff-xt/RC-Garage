import type { VehicleType } from "../schemas";
import type { Suggestion } from "./types";

/*
 * Popular ready-to-run models and the parts they leave the factory with,
 * so a new rig can start with its stock parts filled in.
 *
 * Every part here was read off the maker's own product page or box
 * contents in December 2026; `source` says which page. Makers revise their
 * models, so each entry names the version it describes, and the form shows
 * the parts as a suggestion to untick or edit, never as fact about the
 * person's own rig.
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
  brand: string;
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

const traxxas = (slot: string, name: string): StockPart => ({
  slot,
  name,
  brand: "Traxxas",
});
const spektrum = (slot: string, name: string): StockPart => ({
  slot,
  name,
  brand: "Spektrum",
});

export const stockModels: readonly StockModel[] = [
  {
    make: "Arrma",
    model: "Granite 223S BLX 4X4",
    type: "truck",
    aliases: ["granite 3s", "granite 4x4", "granite blx"],
    version: "the 223S version with DSC (ARA4302V4)",
    parts: [
      spektrum("esc", "SLT 80A 2-in-1 ESC and receiver"),
      spektrum("motor", "3100Kv brushless"),
      spektrum("steering servo", "S662"),
      spektrum("radio", "SLT3"),
    ],
    source: "https://www.arrma-rc.com/en/product/ARA4302V4T1.html",
  },
  {
    make: "Arrma",
    model: "Kraton 6S BLX",
    type: "truck",
    aliases: ["kraton 6s", "kraton v6", "kraton"],
    version: "the V6 ready-to-run version (ARA8608V6)",
    parts: [
      spektrum("esc", "Firma 150A Smart V2"),
      spektrum("motor", "Firma 4074 2050Kv"),
      spektrum("steering servo", "S665"),
      spektrum("radio", "SLT3"),
      spektrum("receiver", "SR315"),
    ],
    source:
      "https://horizonhobby.com/product/1-8-kraton-6s-4x4-rtr-brushless-speed-truck-blue-orange/ARA8608V6T1.html",
  },
  {
    make: "Axial",
    model: "SCX10 III Base Camp",
    type: "crawler",
    aliases: ["scx10.3", "scx10 3", "base camp", "basecamp"],
    version: "the brushed ready-to-run version (AXI03027)",
    parts: [
      spektrum("esc", "40A waterproof brushed"),
      { slot: "motor", name: "35T 540 brushed", brand: "Dynamite" },
      spektrum("steering servo", "S614"),
      spektrum("radio", "SLT3"),
      spektrum("receiver", "SR315"),
      { slot: "tires", name: "Wildpeak 4.7 R35", brand: "Falken" },
    ],
    source:
      "https://www.axialadventure.com/product/axial-1-10-scx10-iii-base-camp-4x4-rock-crawler-brushed-rtr/AXI03027.html",
  },
  {
    make: "Axial",
    model: "SCX24",
    type: "crawler",
    aliases: ["scx 24", "scx24 jeep", "scx24 c10", "scx24 base camp"],
    version: "versions sold with the Spektrum SLT2 radio",
    parts: [
      spektrum("esc", "10A brushed ESC and SLT receiver"),
      { slot: "motor", name: "88T brushed", brand: "Dynamite" },
      { slot: "steering servo", name: "AS-1", brand: "Axial" },
      spektrum("radio", "SLT2"),
    ],
    source: "https://www.axialadventure.com/AXI-1219.html",
  },
  {
    make: "Traxxas",
    model: "Maxx",
    type: "truck",
    aliases: ["maxx 4s", "widemaxx", "maxx v2"],
    version: "the WideMaxx version (89086-4)",
    parts: [
      traxxas("esc", "Velineon VXL-4s"),
      traxxas("motor", "Velineon 540XL 2400Kv"),
      traxxas("radio", "TQi 2.4GHz"),
      traxxas("tires", "Sledgehammer 2.8"),
    ],
    source: "https://traxxas.com/maxx-89086-4",
  },
  {
    make: "Traxxas",
    model: "Slash 2WD XL-5",
    type: "truck",
    aliases: ["slash 2wd", "slash xl5", "slash xl-5", "slash"],
    version: "the brushed XL-5 version (58034 and 58234)",
    parts: [
      traxxas("esc", "XL-5"),
      traxxas("motor", "Titan 12T 550"),
      traxxas("steering servo", "2075"),
      traxxas("radio", "TQ 2.4GHz"),
    ],
    source: "https://beta.traxxas.com/58034-61-slash-2wd-w-led",
  },
  {
    make: "Traxxas",
    model: "Slash 4X4 VXL",
    type: "truck",
    aliases: ["slash 4x4", "slash 4wd", "slash vxl"],
    version: "the VXL version (68086-4 and later)",
    parts: [
      traxxas("esc", "Velineon VXL-3s"),
      traxxas("motor", "Velineon 3500"),
      traxxas("steering servo", "2075"),
      traxxas("radio", "TQi 2.4GHz"),
    ],
    source: "https://traxxas.com/slash-4x4-vxl-68386-4",
  },
  {
    make: "Traxxas",
    model: "TRX-4",
    type: "crawler",
    aliases: [
      "trx4",
      "trx 4",
      "trx-4 defender",
      "trx-4 bronco",
      "trx-4 blazer",
    ],
    version: "versions with the TQi radio, such as the Defender (82256-4)",
    parts: [
      traxxas("esc", "XL-5 HV"),
      traxxas("motor", "Titan 21T 550 reverse rotation"),
      traxxas("steering servo", "2075X"),
      traxxas("radio", "TQi 2.4GHz 4-channel"),
      traxxas("receiver", "6533"),
    ],
    source: "https://traxxas.com/trx-4-land-rover-defender-82256-4",
  },
  {
    make: "Traxxas",
    model: "TRX-4M",
    type: "crawler",
    aliases: ["trx4m", "trx 4m", "trx-4m defender", "trx-4m bronco"],
    version: "the 1/18 scale versions (97054-1 and 97074-1)",
    parts: [
      traxxas("esc", "ECM-2.5 ESC and receiver"),
      traxxas("motor", "Titan 180 87T"),
      traxxas("steering servo", "2065T"),
      traxxas("radio", "TQ 2.4GHz"),
    ],
    source: "https://traxxas.com/trx-4m-land-rover-defender-97054-1",
  },
  {
    make: "Traxxas",
    model: "X-Maxx 8s",
    type: "truck",
    aliases: ["xmaxx", "x maxx", "x-maxx"],
    version: "the 8s version (77086-4 and 77096-4)",
    parts: [
      traxxas("esc", "Velineon VXL-8s"),
      traxxas("motor", "Velineon 1200XL 1275Kv"),
      traxxas("radio", "TQi 2.4GHz"),
    ],
    source: "https://beta.traxxas.com/77096-4-x-maxx",
  },
];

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
