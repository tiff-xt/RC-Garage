import { parseSocialLogins, type SocialProvider } from "@rc-fleets/core";

/*
 * Each sign-in service stays hidden until it is named in
 * NEXT_PUBLIC_SOCIAL_LOGINS, because a button for a service that has not
 * been set up in Supabase only leads to an error page. See
 * docs/SOCIAL-LOGIN.md for the setup steps.
 */

/** The services switched on for this deployment. Empty means none. */
export const enabledSocialProviders: SocialProvider[] = parseSocialLogins(
  process.env.NEXT_PUBLIC_SOCIAL_LOGINS,
);

/** Where a service sends people back to once they have signed in. */
export const socialReturnPath = "/signed-in";
