import type { VehicleType } from "../schemas";
import { brands, popularBrands } from "./brands";
import { partKinds } from "./part-kinds";
import type { CatalogBrand, PartGroup, PartKind, Suggestion } from "./types";

export { brands, popularBrands } from "./brands";
export { partKinds } from "./part-kinds";
export * from "./models";
export * from "./types";

/*
 * Turning the catalog into suggestion lists, and searching them.
 *
 * Everything here suggests and nothing restricts: the fields these lists
 * feed always accept whatever a person types.
 */

/** Lower case with spaces and punctuation removed: "Pro-Line" is "proline". */
function squash(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

const groupLabels: Record<PartGroup, string> = {
  esc: "ESCs",
  motor: "motors",
  engine: "engines",
  servo: "servos",
  radio: "radios",
  receiver: "receivers",
  battery: "batteries",
  tires: "tires",
  wheels: "wheels",
  body: "bodies",
  chassis: "chassis parts",
  suspension: "suspension",
  drivetrain: "drivetrain",
  hardware: "hardware",
  frame: "frames",
  "flight-controller": "flight controllers",
  vtx: "video",
  camera: "cameras",
  antenna: "antennas",
  gps: "GPS",
  props: "props",
  gyro: "gyros",
  blades: "blades",
  "landing-gear": "landing gear",
  hull: "hulls",
  lights: "lights",
  winch: "winches",
};

const typeLabels: Record<VehicleType, string> = {
  car: "cars",
  truck: "trucks",
  crawler: "crawlers",
  drone: "drones",
  plane: "planes",
  helicopter: "helicopters",
  boat: "boats",
  other: "other rigs",
};

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A few words on what a brand is known for, shown beside its name. */
function describeBrand(brand: CatalogBrand): string {
  const things = [
    ...brand.makes.map((type) => typeLabels[type]),
    ...brand.parts.map((group) => groupLabels[group]),
  ];
  const shown = things.slice(0, 3).join(", ");
  return capitalise(things.length > 3 ? `${shown} and more` : shown);
}

function toSuggestion(brand: CatalogBrand): Suggestion {
  const note = describeBrand(brand);
  return {
    value: brand.name,
    aliases: brand.aliases,
    ...(note ? { note } : {}),
  };
}

/** The kinds of part to offer for a rig, most commonly changed first. */
export function partKindSuggestions(type: VehicleType): Suggestion[] {
  const seen = new Set<string>();
  const suggestions: Suggestion[] = [];
  for (const kind of partKinds) {
    if (type !== "other" && !kind.types.includes(type)) continue;
    if (seen.has(kind.slot)) continue;
    seen.add(kind.slot);
    suggestions.push({ value: kind.label, aliases: kind.aliases });
  }
  return suggestions;
}

/** The catalog entry for a kind of part someone typed, if it is a known one. */
export function findPartKind(
  text: string,
  type: VehicleType,
): PartKind | undefined {
  const wanted = squash(text);
  if (!wanted) return undefined;
  const matches = (kind: PartKind) =>
    squash(kind.slot) === wanted ||
    kind.aliases.some((alias) => squash(alias) === wanted);
  return (
    partKinds.find((kind) => kind.types.includes(type) && matches(kind)) ??
    partKinds.find(matches)
  );
}

/**
 * Brands to offer for a part. Those that make this kind of part for this
 * kind of rig come first, then others that make this kind of part, then
 * the rest of what is used on this kind of rig, then everything else.
 */
export function brandSuggestions(
  type: VehicleType,
  partKind?: string,
): Suggestion[] {
  const group = partKind ? findPartKind(partKind, type)?.group : undefined;
  const rank = (brand: CatalogBrand): number => {
    const fitsRig = type === "other" || brand.usedOn.includes(type);
    const fitsPart = group ? brand.parts.includes(group) : false;
    if (fitsPart && fitsRig) return 0;
    if (fitsPart) return 1;
    if (fitsRig && brand.parts.length > 0) return 2;
    if (fitsRig) return 3;
    return 4;
  };
  return sortByRank(brands, rank).map(toSuggestion);
}

/** Makers of whole rigs, with makers of this kind of rig first. */
export function makeSuggestions(type: VehicleType): Suggestion[] {
  const makers = brands.filter((brand) => brand.makes.length > 0);
  return sortByRank(makers, (brand) =>
    type !== "other" && brand.makes.includes(type) ? 0 : 1,
  ).map(toSuggestion);
}

/** Orders by rank, then well-known names first, then alphabetically. */
function sortByRank(
  list: readonly CatalogBrand[],
  rank: (brand: CatalogBrand) => number,
) {
  return list
    .map((brand) => ({
      brand,
      rank: rank(brand),
      popular: popularBrands.has(brand.name) ? 0 : 1,
    }))
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.popular - b.popular ||
        a.brand.name.localeCompare(b.brand.name),
    )
    .map((entry) => entry.brand);
}

/**
 * The suggestions that match what has been typed, best first. With nothing
 * typed, the start of the list as given. Matching ignores case, spaces and
 * punctuation, and also looks at each suggestion's other spellings.
 */
export function searchSuggestions(
  suggestions: readonly Suggestion[],
  query: string,
  limit = 8,
): Suggestion[] {
  const wanted = squash(query);
  if (!wanted) return suggestions.slice(0, limit);

  const scored: { suggestion: Suggestion; score: number; order: number }[] = [];
  suggestions.forEach((suggestion, order) => {
    const value = squash(suggestion.value);
    const aliases = suggestion.aliases.map(squash);
    const words = suggestion.value.toLowerCase().split(/[^a-z0-9]+/);
    let score: number;
    if (value === wanted) score = 0;
    else if (aliases.includes(wanted)) score = 1;
    else if (value.startsWith(wanted)) score = 2;
    else if (words.some((word) => word.startsWith(wanted))) score = 3;
    else if (aliases.some((alias) => alias.startsWith(wanted))) score = 4;
    else if (value.includes(wanted)) score = 5;
    else if (aliases.some((alias) => alias.includes(wanted))) score = 6;
    else return;
    scored.push({ suggestion, score, order });
  });
  return scored
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .slice(0, limit)
    .map((entry) => entry.suggestion);
}

const brandByName = new Map(brands.map((brand) => [squash(brand.name), brand]));

/**
 * Tidies a typed brand to the way the brand writes it, when it is one from
 * the catalog: "hobbywing" becomes "Hobbywing", "pro line" becomes
 * "Pro-Line". Anything else is returned as typed, trimmed. Only the name
 * itself is matched, never a nickname, so nothing is rewritten by guesswork.
 */
export function tidyBrand(text: string): string {
  const trimmed = text.trim();
  return brandByName.get(squash(trimmed))?.name ?? trimmed;
}
