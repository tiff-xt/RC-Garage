import { localDay, webSourcesSchema, type WebSource } from "@rc-fleets/core";
import { z } from "zod";
import {
  chatProposalSchema,
  proposalStatusSchema,
  type ChatErrorCode,
  type ChatProposal,
  type ChatRequest,
  type ChatResponse,
  type ProposalStatus,
} from "./chat-types";
import { aiProviders } from "./ai-providers";
import { getOwnKey } from "./own-key";
import { getSupabase } from "./supabase";

/*
 * Chat from the browser's side. Conversations and messages are read straight
 * from the database, where the access rules limit each person to their own.
 * Sending a message goes through the app's own /api/chat route, because
 * that is where the model key lives.
 */

export interface ChatThread {
  id: string;
  title: string;
  /** The rig the conversation was started from, if any. */
  vehicleId: string | null;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Changes the assistant prepared with this reply. */
  proposals: ChatProposal[];
  proposalStatus: ProposalStatus | null;
  /** Web pages the reply was built from, when their own key searched. */
  sources: WebSource[];
}

const threadRows = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    vehicle_id: z.string().nullable(),
    updated_at: z.string(),
  }),
);

const messageRows = z.array(
  z.object({
    id: z.string(),
    role: z.enum(["user", "assistant"]),
    content: z.string(),
    // Read leniently: a proposal this version cannot read is left out
    // instead of breaking the whole conversation.
    proposal: z.unknown(),
    proposal_status: proposalStatusSchema.nullable(),
    // Absent on databases from before sources were kept.
    sources: z.unknown().optional(),
  }),
);

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/** Conversations, most recent first. Pass a rig to see only that rig's. */
export async function listThreads(vehicleId?: string): Promise<ChatThread[]> {
  let query = client()
    .from("threads")
    .select("id, title, vehicle_id, updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (vehicleId) query = query.eq("vehicle_id", vehicleId);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load chats: ${error.message}`);
  return threadRows.parse(data).map((row) => ({
    id: row.id,
    title: row.title,
    vehicleId: row.vehicle_id,
    updatedAt: row.updated_at,
  }));
}

export async function listMessages(threadId: string): Promise<ChatMessage[]> {
  const read = (columns: string) =>
    client()
      .from("messages")
      .select(columns)
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });
  let { data, error } = await read(
    "id, role, content, proposal, proposal_status, sources",
  );
  // A database that has not had the sources column added yet.
  if (error && /sources/.test(error.message)) {
    ({ data, error } = await read(
      "id, role, content, proposal, proposal_status",
    ));
  }
  if (error) throw new Error(`Could not load messages: ${error.message}`);
  return messageRows.parse(data).map((row) => {
    const proposals = z.array(chatProposalSchema).safeParse(row.proposal);
    const sources = webSourcesSchema.safeParse(row.sources);
    return {
      id: row.id,
      role: row.role,
      content: row.content,
      proposals: proposals.success ? proposals.data : [],
      proposalStatus: row.proposal_status,
      sources: sources.success ? sources.data : [],
    };
  });
}

export async function setProposalStatus(
  messageId: string,
  status: ProposalStatus,
): Promise<void> {
  const { error } = await client()
    .from("messages")
    .update({ proposal_status: status })
    .eq("id", messageId);
  if (error) throw new Error(`Could not update the message: ${error.message}`);
}

/** Deletes a conversation and its messages. History entries are kept. */
export async function deleteThread(threadId: string): Promise<void> {
  const { error } = await client().from("threads").delete().eq("id", threadId);
  if (error) throw new Error(`Could not delete the chat: ${error.message}`);
}

const responseSchema: z.ZodType<ChatResponse> = z.union([
  z.object({
    ok: z.literal(true),
    threadId: z.string(),
    remainingToday: z.number().nullable(),
  }),
  z.object({
    ok: z.literal(false),
    error: z.enum([
      "not_configured",
      "not_signed_in",
      "invalid",
      "daily_limit",
      "busy",
      "own_key_rejected",
      "own_key_limit",
      "own_key_model",
      "failed",
    ]),
    limit: z.number().optional(),
  }),
]);

/** Sends one message and waits for the assistant's reply to be saved. */
export async function sendMessage(
  input: Omit<ChatRequest, "ownKey" | "today" | "utcOffset">,
): Promise<ChatResponse> {
  const { data } = await client().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: "not_signed_in" };
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      // A saved key of the person's own rides along and is used just once.
      body: JSON.stringify({
        ...input,
        ownKey: getOwnKey() ?? undefined,
        today: localDay(new Date().toISOString()),
        utcOffset: new Date().getTimezoneOffset(),
      }),
    });
    const parsed = responseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "failed" };
  }
}

/** Whether adding a key of their own would get the person past this error. */
export function ownKeyWouldHelp(error: ChatErrorCode): boolean {
  return error === "daily_limit" || error === "busy";
}

/** What to tell the person when a message could not be answered. */
export function chatErrorMessage(error: ChatErrorCode, limit?: number): string {
  const provider = aiProviders[getOwnKey()?.provider ?? "groq"].label;
  switch (error) {
    case "own_key_rejected":
      return `${provider} did not accept your key. Check it in Settings.`;
    case "own_key_limit":
      return `Your ${provider} account is at its limit or out of credit. Check it with ${provider}, or remove your key in Settings to use the free messages.`;
    case "own_key_model":
      return `${provider} did not accept the request. If you set a model name in Settings, check it or clear it.`;
    case "daily_limit":
      return `You have used today's ${limit ? `${String(limit)} ` : ""}messages. The count resets at midnight UTC.`;
    case "busy":
      return "The assistant is at its limit right now. Try again in a few minutes.";
    case "not_signed_in":
      return "Your session has ended. Log in again to keep chatting.";
    case "not_configured":
      return "Chat is not switched on yet.";
    case "invalid":
      return "That message could not be sent. Keep it under 2,000 characters.";
    case "failed":
      return "The assistant could not answer. Your message was not saved. Try again.";
  }
}
