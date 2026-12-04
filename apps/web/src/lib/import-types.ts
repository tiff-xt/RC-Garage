import { MAX_IMPORT_CHARS, type CheckedRig } from "@rc-fleets/core";
import { z } from "zod";
import { ownKeySchema } from "./ai-providers";

/** Imports allowed on the site's shared AI key, per account, ever. */
export const FREE_IMPORTS = 1;

export const importRequestSchema = z.object({
  /** The person's list, as text. */
  text: z.string().trim().min(1).max(MAX_IMPORT_CHARS),
  /** The person's own AI key, if they have set one. Used once, never stored. */
  ownKey: ownKeySchema.optional(),
});
export type ImportRequest = z.infer<typeof importRequestSchema>;

export type ImportErrorCode =
  | "not_configured"
  | "not_signed_in"
  | "invalid"
  /** The free import has been used and there is no key of their own. */
  | "free_used"
  /** Another free import is being read, or one failed moments ago. */
  | "in_progress"
  /** The list was read, and no rigs were found in it. */
  | "nothing_found"
  | "busy"
  | "own_key_rejected"
  | "own_key_limit"
  | "own_key_model"
  | "failed";

export type ImportResponse =
  { ok: true; rigs: CheckedRig[] } | { ok: false; error: ImportErrorCode };
