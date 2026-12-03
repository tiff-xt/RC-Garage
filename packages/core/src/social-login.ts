/*
 * Sign-in through another service ("Continue with Google"). Shared so the
 * website and the later mobile app offer the same services in the same order.
 */

/** Every service the app knows how to offer, in the order they are shown. */
export const socialProviders = [
  { id: "google", name: "Google" },
  { id: "apple", name: "Apple" },
  { id: "facebook", name: "Facebook" },
  { id: "discord", name: "Discord" },
] as const;

export type SocialProvider = (typeof socialProviders)[number];
export type SocialProviderId = SocialProvider["id"];

/** Reads a comma-separated list of service ids, ignoring anything unknown. */
export function parseSocialLogins(value: string | undefined): SocialProvider[] {
  const wanted = new Set(
    (value ?? "")
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean),
  );
  return socialProviders.filter((provider) => wanted.has(provider.id));
}

/**
 * Whether an account was created moments ago, which tells a first sign-in
 * through a service (a new account) from a returning one.
 */
export function isNewAccount(
  createdAt: string | undefined,
  now: number = Date.now(),
): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && now - created < 60_000;
}
