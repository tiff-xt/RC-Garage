import type {
  NewPasswordInput,
  PasswordResetRequest,
  SignInInput,
  SignUpInput,
  SocialProviderId,
} from "@rc-fleets/core";
import { clearCachedGarages } from "./garage-cache";
import { socialReturnPath } from "./social-login";
import { getSupabase, supabaseConfigured } from "./supabase";

export type AuthFailure =
  | "not_configured"
  | "invalid_credentials"
  | "email_not_confirmed"
  | "no_session"
  | "rate_limited"
  | "failed";

export type AuthResult =
  | {
      ok: true;
      /** True when the person must click a link in an email before signing in. */
      confirmEmail?: boolean;
    }
  | { ok: false; reason: AuthFailure };

/**
 * What the account screens need from an auth provider. The screens depend on
 * this interface only, so the provider can be swapped without touching them.
 */
export interface AuthClient {
  signIn(input: SignInInput): Promise<AuthResult>;
  signUp(input: SignUpInput): Promise<AuthResult>;
  /**
   * Sends the person to another service to sign in. On success the browser
   * leaves the page, so the promise only matters when it reports a failure.
   */
  signInWith(provider: SocialProviderId): Promise<AuthResult>;
  requestPasswordReset(input: PasswordResetRequest): Promise<AuthResult>;
  setNewPassword(input: NewPasswordInput): Promise<AuthResult>;
  signOut(): Promise<void>;
}

/** Whether people can create accounts and sign in. */
export const accountsOpen: boolean = supabaseConfigured;

export const accountsClosedMessage =
  "Accounts are not open yet. You can use the garage as a guest in the meantime.";

const notConfigured = (): Promise<AuthResult> =>
  Promise.resolve({ ok: false, reason: "not_configured" });

/** Used when Supabase is not configured. Every call reports that plainly. */
const unconfiguredAuthClient: AuthClient = {
  signIn: notConfigured,
  signUp: notConfigured,
  signInWith: notConfigured,
  requestPasswordReset: notConfigured,
  setNewPassword: notConfigured,
  signOut: () => Promise.resolve(),
};

/** Maps a Supabase auth error onto the reasons the screens know how to explain. */
function failure(error: {
  code?: string;
  status?: number;
  message?: string;
}): AuthResult {
  if (
    error.code === "invalid_credentials" ||
    /invalid login credentials/i.test(error.message ?? "")
  ) {
    return { ok: false, reason: "invalid_credentials" };
  }
  if (error.code === "email_not_confirmed") {
    return { ok: false, reason: "email_not_confirmed" };
  }
  if (error.code === "session_not_found" || error.status === 401) {
    return { ok: false, reason: "no_session" };
  }
  if (error.status === 429) return { ok: false, reason: "rate_limited" };
  return { ok: false, reason: "failed" };
}

export function getAuthClient(): AuthClient {
  const supabase = getSupabase();
  if (!supabase) return unconfiguredAuthClient;
  const origin = window.location.origin;

  return {
    async signIn({ email, password }) {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return error ? failure(error) : { ok: true };
    },

    async signUp({ email, password }) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${origin}/garage` },
      });
      if (error) return failure(error);
      // No session yet means Supabase is waiting for the email link.
      return { ok: true, confirmEmail: data.session === null };
    },

    async signInWith(provider) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${origin}${socialReturnPath}` },
      });
      return error ? failure(error) : { ok: true };
    },

    async requestPasswordReset({ email }) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/update-password`,
      });
      return error ? failure(error) : { ok: true };
    },

    async setNewPassword({ password }) {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return { ok: false, reason: "no_session" };
      const { error } = await supabase.auth.updateUser({ password });
      return error ? failure(error) : { ok: true };
    },

    async signOut() {
      clearCachedGarages();
      await supabase.auth.signOut();
    },
  };
}
