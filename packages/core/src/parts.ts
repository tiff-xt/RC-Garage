import type { Component } from "./schemas";

/**
 * A part's name as shown to people: its brand, then its name. The brand is
 * left off when there is none or when the name already starts with it, so
 * "Hobbywing" plus "Hobbywing Max4" is not shown doubled.
 */
export function partLabel(part: Pick<Component, "name" | "brand">): string {
  const brand = part.brand?.trim();
  if (!brand) return part.name;
  return part.name.toLowerCase().startsWith(brand.toLowerCase())
    ? part.name
    : `${brand} ${part.name}`;
}
