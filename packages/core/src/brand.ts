/**
 * The single place the product name lives. Everything user-facing reads from
 * here, so a rename is a one-file change.
 */
export const brand = {
  name: "RC Garage",
  shortName: "RC Garage",
  tagline: "Every rig. Every wrench turn.",
  description:
    "Keep a full history for every RC vehicle you own, and ask what you changed, when, and what to try next.",
} as const;

export type Brand = typeof brand;
