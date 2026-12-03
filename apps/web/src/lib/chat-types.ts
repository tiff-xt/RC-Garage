import { partLabel } from "@rc-fleets/core";
import { z } from "zod";
import { ownKeySchema } from "./ai-providers";

/*
 * Shapes shared by the chat server route and the chat screens.
 */

const id = z.string().min(1);

/** A change the assistant has prepared and the person has yet to confirm. */
export const chatProposalSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("install_part"),
    vehicleId: id,
    vehicleName: z.string(),
    slot: z.string(),
    name: z.string(),
    brand: z.string().optional(),
    note: z.string().optional(),
  }),
  z.object({
    kind: z.literal("remove_part"),
    vehicleId: id,
    vehicleName: z.string(),
    componentId: id,
    name: z.string(),
    slot: z.string(),
  }),
  z.object({
    kind: z.literal("log_entry"),
    vehicleId: id,
    vehicleName: z.string(),
    entryKind: z.enum(["maintenance", "note"]),
    summary: z.string(),
    detail: z.string().optional(),
  }),
  z.object({
    kind: z.literal("log_run"),
    vehicleId: id,
    vehicleName: z.string(),
    packs: z.number().int().min(1).max(99),
    note: z.string().optional(),
  }),
]);
export type ChatProposal = z.infer<typeof chatProposalSchema>;

export const proposalStatusSchema = z.enum([
  "pending",
  "confirmed",
  "dismissed",
]);
export type ProposalStatus = z.infer<typeof proposalStatusSchema>;

/** What the browser sends to start or continue a conversation. */
export const chatRequestSchema = z.object({
  threadId: z.uuid().optional(),
  /** Ties a new conversation to a rig. Ignored for an existing one. */
  vehicleId: z.uuid().optional(),
  message: z.string().trim().min(1).max(2000),
  /** The person's own AI key, if they have set one. Used once, never stored. */
  ownKey: ownKeySchema.optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export type ChatErrorCode =
  | "not_configured"
  | "not_signed_in"
  | "invalid"
  | "daily_limit"
  | "busy"
  | "own_key_rejected"
  | "own_key_limit"
  | "own_key_model"
  | "failed";

export type ChatResponse =
  | {
      ok: true;
      threadId: string;
      /** Null when the person uses their own key, which has no daily limit. */
      remainingToday: number | null;
    }
  | { ok: false; error: ChatErrorCode; limit?: number };

/** One line describing a proposal, for the confirm card. */
export function describeProposal(proposal: ChatProposal): string {
  switch (proposal.kind) {
    case "install_part":
      return `Install ${partLabel({ name: proposal.name, brand: proposal.brand ?? null })} (${proposal.slot}) on ${proposal.vehicleName}`;
    case "remove_part":
      return `Remove ${proposal.name} (${proposal.slot}) from ${proposal.vehicleName}`;
    case "log_entry":
      return `${proposal.entryKind === "maintenance" ? "Maintenance" : "Note"} on ${proposal.vehicleName}: ${proposal.summary}`;
    case "log_run":
      return `Log a run on ${proposal.vehicleName}: ${proposal.packs} ${proposal.packs === 1 ? "pack" : "packs"}`;
  }
}

export const DEFAULT_DAILY_LIMIT = 20;
