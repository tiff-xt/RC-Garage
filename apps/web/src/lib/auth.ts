import type {
  NewPasswordInput,
  PasswordResetRequest,
  SignInInput,
  SignUpInput,
} from "@rc-garage/core";

export type AuthResult =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "invalid_credentials" | "failed" };

/**
 * What the account screens need from an auth provider. The screens depend on
 * this interface only, so connecting Supabase later means writing one
 * implementation of it and returning that from `getAuthClient`.
 */
export interface AuthClient {
  signIn(input: SignInInput): Promise<AuthResult>;
  signUp(input: SignUpInput): Promise<AuthResult>;
  requestPasswordReset(input: PasswordResetRequest): Promise<AuthResult>;
  setNewPassword(input: NewPasswordInput): Promise<AuthResult>;
}

const notConfigured = (): Promise<AuthResult> =>
  Promise.resolve({ ok: false, reason: "not_configured" });

/** Used until an auth provider is connected. Every call reports that plainly. */
const unconfiguredAuthClient: AuthClient = {
  signIn: notConfigured,
  signUp: notConfigured,
  requestPasswordReset: notConfigured,
  setNewPassword: notConfigured,
};

/**
 * Whether people can create accounts and sign in. Stays false until an auth
 * provider is connected; the account screens explain this instead of failing.
 */
export const accountsOpen: boolean = false;

export function getAuthClient(): AuthClient {
  // No provider is wired up yet.
  return unconfiguredAuthClient;
}

export const accountsClosedMessage =
  "Accounts are not open yet. You can use the garage as a guest in the meantime.";
