import { partLabel, vehicleTypes } from "@rc-fleets/core";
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
    price: z.number().min(0).max(1_000_000).optional(),
    keepReplaced: z.boolean().optional(),
    note: z.string().optional(),
  }),
  z.object({
    kind: z.literal("remove_part"),
    vehicleId: id,
    vehicleName: z.string(),
    componentId: id,
    name: z.string(),
    slot: z.string(),
    keep: z.boolean().optional(),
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
    batteries: z.array(z.object({ id, name: z.string() })).optional(),
  }),
  z.object({
    kind: z.literal("add_rig"),
    name: z.string().min(1).max(80),
    type: z.enum(vehicleTypes),
    make: z.string().max(80).optional(),
    model: z.string().max(80).optional(),
    notes: z.string().max(4000).optional(),
    purchasedOn: z.string().optional(),
    purchasePrice: z.number().min(0).max(1_000_000).optional(),
    parts: z
      .array(
        z.object({
          slot: z.string().min(1).max(40),
          name: z.string().min(1).max(120),
          brand: z.string().max(80).optional(),
        }),
      )
      .max(20)
      .optional(),
  }),
  z.object({
    kind: z.literal("add_todo"),
    vehicleId: id,
    vehicleName: z.string(),
    text: z.string(),
  }),
  z.object({
    kind: z.literal("add_reminder"),
    vehicleId: id,
    vehicleName: z.string(),
    title: z.string(),
    everyRuns: z.number().int().min(1).max(999).optional(),
    everyDays: z.number().int().min(1).max(3650).optional(),
  }),
  z.object({
    kind: z.literal("complete_reminder"),
    vehicleId: id,
    vehicleName: z.string(),
    reminderId: id,
    title: z.string(),
  }),
  z.object({
    kind: z.literal("fit_spare"),
    vehicleId: id,
    vehicleName: z.string(),
    itemId: id,
    name: z.string(),
    slot: z.string(),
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
  /**
   * Today's date where the person is, as yyyy-mm-dd, so "today" and "last
   * month" mean what they mean to them and not to the server's clock.
   */
  today: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /**
   * Minutes their clock is behind UTC, as the browser reports it, so the
   * dates of history entries are given in their days too.
   */
  utcOffset: z.number().int().min(-900).max(900).optional(),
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

/**
 * Whether the app saves a proposed change straight away, with an undo, in
 * place of asking first. True only for changes that can be cleanly taken
 * back: a new rig, a to-do, a reminder, a note or maintenance entry, and a
 * run that names no batteries.
 *
 * Fitting or removing a part writes history that cannot be deleted, marking
 * a reminder done restarts its count, and a run with batteries adds to
 * their cycles. Those still wait for a tap.
 */
export function savesItself(proposal: ChatProposal): boolean {
  switch (proposal.kind) {
    case "add_rig":
    case "add_todo":
    case "add_reminder":
    case "log_entry":
      return true;
    case "log_run":
      return (proposal.batteries?.length ?? 0) === 0;
    case "install_part":
    case "remove_part":
    case "complete_reminder":
    case "fit_spare":
      return false;
  }
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** One line describing a proposal, for the confirm card. */
export function describeProposal(proposal: ChatProposal): string {
  switch (proposal.kind) {
    case "install_part": {
      const part = partLabel({
        name: proposal.name,
        brand: proposal.brand ?? null,
      });
      const price =
        proposal.price === undefined ? "" : `, $${proposal.price.toFixed(2)}`;
      const keep = proposal.keepReplaced
        ? ", keeping the old one in the parts bin"
        : "";
      return `Install ${part} (${proposal.slot}) on ${proposal.vehicleName}${price}${keep}`;
    }
    case "remove_part":
      return `Remove ${proposal.name} (${proposal.slot}) from ${proposal.vehicleName}${proposal.keep ? " and keep it in the parts bin" : ""}`;
    case "log_entry":
      return `${proposal.entryKind === "maintenance" ? "Maintenance" : "Note"} on ${proposal.vehicleName}: ${proposal.summary}`;
    case "log_run": {
      const used = proposal.batteries?.map((battery) => battery.name) ?? [];
      return `Log a run on ${proposal.vehicleName}: ${plural(proposal.packs, "pack", "packs")}${used.length > 0 ? `, using ${used.join(", ")}` : ""}`;
    }
    case "add_rig": {
      const makeModel = [proposal.make, proposal.model]
        .filter(Boolean)
        .join(" ");
      const parts = proposal.parts?.length ?? 0;
      return `Add rig: ${proposal.name} (${[proposal.type, makeModel].filter(Boolean).join(", ")})${parts > 0 ? `, with ${plural(parts, "part", "parts")}` : ""}`;
    }
    case "add_todo":
      return `Add to ${proposal.vehicleName}'s to-do list: ${proposal.text}`;
    case "add_reminder": {
      const every = [
        proposal.everyRuns ? plural(proposal.everyRuns, "pack", "packs") : "",
        proposal.everyDays ? plural(proposal.everyDays, "day", "days") : "",
      ]
        .filter(Boolean)
        .join(" or ");
      return `Remind on ${proposal.vehicleName}: ${proposal.title}, every ${every}`;
    }
    case "complete_reminder":
      return `Mark done on ${proposal.vehicleName}: ${proposal.title}`;
    case "fit_spare":
      return `Fit ${proposal.name} (${proposal.slot}) from the parts bin to ${proposal.vehicleName}`;
  }
}

export const DEFAULT_DAILY_LIMIT = 20;
