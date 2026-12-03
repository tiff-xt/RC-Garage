import type { VehicleType } from "../schemas";

/*
 * The parts catalog: the kinds of part a rig has and the brands that make
 * rigs and parts. It only ever suggests. Every field it feeds still takes
 * anything a person types, because no list keeps up with this hobby.
 */

/** What a brand makes, in broad groups. Part kinds map onto these. */
export const partGroups = [
  "esc",
  "motor",
  "engine",
  "servo",
  "radio",
  "receiver",
  "battery",
  "tires",
  "wheels",
  "body",
  "chassis",
  "suspension",
  "drivetrain",
  "hardware",
  "frame",
  "flight-controller",
  "vtx",
  "camera",
  "antenna",
  "gps",
  "props",
  "gyro",
  "blades",
  "landing-gear",
  "hull",
  "lights",
  "winch",
] as const;
export type PartGroup = (typeof partGroups)[number];

export interface CatalogBrand {
  /** The name as the brand writes it. */
  name: string;
  /** Other spellings and nicknames people type, such as "HW" or "Spectrum". */
  aliases: readonly string[];
  /** The kinds of rig this brand sells whole, if any. */
  makes: readonly VehicleType[];
  /** The groups of parts this brand sells, if any. */
  parts: readonly PartGroup[];
  /** The kinds of rig this brand's products are mostly bought for. */
  usedOn: readonly VehicleType[];
}

export interface PartKind {
  /** What is stored as the part's kind. Lower case. */
  slot: string;
  /** How it is shown in the list. */
  label: string;
  /** Other words for it, such as "speed controller" for ESC. */
  aliases: readonly string[];
  /** Which brands to offer first for this kind of part. */
  group: PartGroup;
  /** The kinds of rig that have this part. */
  types: readonly VehicleType[];
}

/** One row in a suggestion list. */
export interface Suggestion {
  /** What goes into the field when picked. */
  value: string;
  /** Extra words the search also matches. */
  aliases: readonly string[];
  /** A short note shown beside the value, such as "ESC, motor". */
  note?: string;
}
