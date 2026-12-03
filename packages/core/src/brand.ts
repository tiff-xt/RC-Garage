/**
 * The single place the product name lives. Everything user-facing reads from
 * here, so a rename is a one-file change.
 */
export const brand = {
  name: "RC Fleets",
  shortName: "RC Fleets",
  tagline: "Wrench now. Remember later.",
  /** The live site's address, used for link previews. No trailing slash. */
  url: "https://www.rcfleets.com",
  /** "beta" shows a Beta tag by the logo. Change to "live" at launch. */
  stage: "beta" as "beta" | "live",
  description:
    "Keep a full history for every RC vehicle you own, and ask what you changed, when, and what to try next.",
  /**
   * Details the privacy policy and terms need. Anything still in square
   * brackets is unfilled, and the legal pages show a draft notice until
   * none are left.
   */
  legal: {
    // A plain brand name, not a registered company. Change this, and
    // register the name, before the service takes payments.
    operator: "RC Fleets",
    contactEmail: "rcgarageapp@gmail.com",
    governingLaw: "Colorado",
    effectiveDate: "December 2, 2026",
    aiProvider: "Groq",
  },
} as const;

export type Brand = typeof brand;
