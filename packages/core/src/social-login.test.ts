import { describe, expect, it } from "vitest";
import { isNewAccount, parseSocialLogins } from "./social-login";

describe("parseSocialLogins", () => {
  it("offers nothing when the setting is missing or empty", () => {
    expect(parseSocialLogins(undefined)).toEqual([]);
    expect(parseSocialLogins("  ")).toEqual([]);
  });

  it("reads a list, forgiving spaces and capitals", () => {
    expect(parseSocialLogins(" Google, discord ").map((p) => p.id)).toEqual([
      "google",
      "discord",
    ]);
  });

  it("keeps the app's own order and drops unknown or repeated names", () => {
    expect(
      parseSocialLogins("discord,myspace,google,google").map((p) => p.id),
    ).toEqual(["google", "discord"]);
  });
});

describe("isNewAccount", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");

  it("is true for an account made in the last minute", () => {
    expect(isNewAccount("2026-12-03T11:59:30Z", now)).toBe(true);
  });

  it("is false for an older account, or when the date is missing or bad", () => {
    expect(isNewAccount("2026-11-01T09:00:00Z", now)).toBe(false);
    expect(isNewAccount(undefined, now)).toBe(false);
    expect(isNewAccount("not a date", now)).toBe(false);
  });
});
