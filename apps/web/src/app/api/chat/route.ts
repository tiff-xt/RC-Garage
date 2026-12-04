import {
  collectSources,
  stripCitationMarks,
  type WebSource,
} from "@rc-fleets/core";
import { RemoteGarageRepository } from "@rc-fleets/db";
import * as Sentry from "@sentry/nextjs";
import { createSupabaseBackend } from "@rc-fleets/db/supabase";
import { createClient } from "@supabase/supabase-js";
import {
  APICallError,
  generateText,
  RetryError,
  stepCountIs,
  type ModelMessage,
} from "ai";
import { z } from "zod";
import { buildSystemPrompt, buildTools } from "@/lib/assistant";
import { ownModel, ownSearchTools, sharedModel } from "@/lib/assistant-model";
import {
  chatRequestSchema,
  DEFAULT_DAILY_LIMIT,
  type ChatErrorCode,
  type ChatProposal,
  type ChatResponse,
} from "@/lib/chat-types";
import { env, features } from "@/lib/env";

/*
 * POST /api/chat: one turn of a conversation with the assistant.
 *
 * The browser sends the person's Supabase access token. Every database call
 * here is made with that token, so the database's access rules apply and
 * this route can only ever see or write the signed-in person's own rows.
 * The Groq key never leaves the server.
 */

/** A reply with a tool call or two can take a while on a busy free tier. */
export const maxDuration = 60;

/** How many earlier messages are sent to the model for context. */
const HISTORY_LIMIT = 20;

const dailyLimit = (() => {
  const parsed = Number(env.CHAT_DAILY_LIMIT);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_LIMIT;
})();

const storedMessages = z.array(
  z.object({ role: z.enum(["user", "assistant"]), content: z.string() }),
);
const storedThreads = z.array(
  z.object({ id: z.string(), vehicle_id: z.string().nullable() }),
);

function reply(body: ChatResponse, status: number): Response {
  return Response.json(body, { status });
}

function fail(error: ChatErrorCode, status: number, limit?: number): Response {
  return reply({ ok: false, error, ...(limit ? { limit } : {}) }, status);
}

export async function POST(request: Request): Promise<Response> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const sharedKey = env.GROQ_API_KEY;
  if (!features.assistant || !url || !key || !sharedKey) {
    return fail("not_configured", 503);
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("not_signed_in", 401);

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } =
    await supabase.auth.getUser(token);
  if (userError) return fail("not_signed_in", 401);
  const userId = userData.user.id;

  const parsed = chatRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return fail("invalid", 400);
  const input = parsed.data;

  // Daily limit on the site's shared key. The count only covers this
  // person's messages, because the access rules hide everyone else's.
  // Someone using their own key is on their own quota, so it does not apply.
  const own = input.ownKey;
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const since = startOfDay.toISOString();
  const usesToday = async () => {
    const counted = await supabase.rpc("chat_uses_since", { since });
    // When the call fails there is no number, and that reads as null.
    const value: unknown = counted.data;
    return typeof value === "number" ? value : null;
  };

  // A place is claimed before the model is called, and counted after the
  // claim. Counting first would let a burst of messages sent together all
  // pass before any of them was counted. The list can only be added to, so
  // deleting a chat does not hand the day's allowance back either.
  let usedToday = 0;
  let claim: string | null = null;
  let ledger = true;
  const before = own ? 0 : await usesToday();
  if (before === null) {
    // Before the database has the counting function, fall back to the
    // older count, so chat keeps working while the database catches up.
    let usage = await supabase
      .from("chat_usage")
      .select("id", { count: "exact", head: true })
      .eq("own_key", false)
      .gte("created_at", since);
    ledger = !usage.error;
    if (usage.error) {
      const countToday = () =>
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("role", "user")
          .gte("created_at", since);
      usage = await countToday().eq("own_key", false);
      if (usage.error) usage = await countToday();
    }
    if (usage.error) return fail("failed", 500);
    usedToday = usage.count ?? 0;
    if (usedToday >= dailyLimit) return fail("daily_limit", 429, dailyLimit);
    usedToday += 1;
  } else if (!own) {
    // Already at the limit: say so without adding another claim.
    if (before >= dailyLimit) return fail("daily_limit", 429, dailyLimit);
    claim = crypto.randomUUID();
    const claimed = await supabase
      .from("chat_usage")
      .insert({ id: claim, own_key: false, pending: true });
    if (claimed.error) return fail("failed", 500);
    const after = await usesToday();
    if (after === null) return fail("failed", 500);
    // The count now includes this message's own claim.
    if (after > dailyLimit) return fail("daily_limit", 429, dailyLimit);
    usedToday = after;
  }

  // Find the conversation, or start one.
  let threadId = input.threadId;
  let focusVehicleId: string | null = null;
  const startedThread = !threadId;
  if (threadId) {
    const found = await supabase
      .from("threads")
      .select("id, vehicle_id")
      .eq("id", threadId);
    const thread = storedThreads.safeParse(found.data).data?.[0];
    if (found.error || !thread) return fail("invalid", 404);
    focusVehicleId = thread.vehicle_id;
  } else {
    threadId = crypto.randomUUID();
    focusVehicleId = input.vehicleId ?? null;
    const created = await supabase.from("threads").insert({
      id: threadId,
      owner_id: userId,
      title: input.message.slice(0, 80),
      vehicle_id: focusVehicleId,
    });
    if (created.error) return fail("failed", 500);
  }

  const userMessageId = crypto.randomUUID();
  const userMessage = {
    id: userMessageId,
    thread_id: threadId,
    role: "user",
    content: input.message,
  };
  let saved = own
    ? await supabase.from("messages").insert({ ...userMessage, own_key: true })
    : await supabase.from("messages").insert(userMessage);
  // The mark needs 0005_chat_own_key.sql. Without it, save the message
  // unmarked instead of failing.
  if (saved.error && own) {
    saved = await supabase.from("messages").insert(userMessage);
  }
  if (saved.error) {
    if (startedThread) {
      await supabase.from("threads").delete().eq("id", threadId);
    }
    return fail("failed", 500);
  }

  // If no reply comes back, take the message out again, so it neither sits
  // unanswered in the conversation nor counts against the daily limit.
  const undo = async () => {
    await (startedThread
      ? supabase.from("threads").delete().eq("id", threadId)
      : supabase.from("messages").delete().eq("id", userMessageId));
  };

  // Context for the model: the garage, and the conversation so far.
  let garage;
  try {
    garage = await new RemoteGarageRepository(
      createSupabaseBackend(supabase),
    ).loadAll();
  } catch {
    await undo();
    return fail("failed", 500);
  }
  const focus =
    garage.vehicles.find((vehicle) => vehicle.id === focusVehicleId) ?? null;

  const earlier = await supabase
    .from("messages")
    .select("role, content")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);
  if (earlier.error) {
    await undo();
    return fail("failed", 500);
  }
  const messages: ModelMessage[] = storedMessages
    .parse(earlier.data)
    .reverse()
    .map((message) => ({ role: message.role, content: message.content }));

  // The person's own date when the page sent a believable one: within a
  // day of the server's, which is as far apart as two clocks can honestly be.
  const serverDay = new Date().toISOString().slice(0, 10);
  const dayApart =
    input.today === undefined
      ? Infinity
      : Math.abs(Date.parse(input.today) - Date.parse(serverDay));
  const today =
    input.today !== undefined && dayApart <= 86_400_000
      ? input.today
      : serverDay;

  const proposals: ChatProposal[] = [];
  // Web search only on the person's own key: it is billed to them. The
  // shared key never searches, so the site's free usage costs nothing more.
  const searchTools = own ? ownSearchTools(own) : {};
  const run = (withSearch: boolean) =>
    generateText({
      model: own ? ownModel(own) : sharedModel(sharedKey),
      instructions: buildSystemPrompt(
        garage,
        focus,
        today,
        userId,
        input.utcOffset,
        withSearch,
      ),
      messages,
      tools: {
        ...buildTools(garage, focus, proposals, userId, input.utcOffset),
        ...(withSearch ? searchTools : {}),
      },
      // Enough for a lookup or a proposal and then the written reply. Their
      // own key gets room for several searches and reading the results.
      stopWhen: stepCountIs(own ? 8 : 4),
      // One quick second try covers a blip without a long wait.
      maxRetries: 1,
      // Groq's search results only come back in the raw response.
      include: { responseBody: withSearch && own?.provider === "groq" },
    });
  let text: string;
  let sources: WebSource[] = [];
  try {
    let result: Awaited<ReturnType<typeof run>>;
    const searching = Object.keys(searchTools).length > 0;
    try {
      result = await run(searching);
    } catch (error) {
      // Some older models refuse search alongside the garage tools. Answer
      // without search rather than not at all; the prompt then says so.
      const cause = RetryError.isInstance(error) ? error.lastError : error;
      const status = APICallError.isInstance(cause) ? cause.statusCode : null;
      if (!searching || status !== 400) throw error;
      proposals.length = 0;
      result = await run(false);
    }
    text = stripCitationMarks(result.text);
    sources = collectSources(result.steps);
  } catch (error) {
    const cause = RetryError.isInstance(error) ? error.lastError : error;
    const status = APICallError.isInstance(cause) ? cause.statusCode : null;
    await undo();
    // A provider saying no is expected and shown to the person. Anything
    // else is a bug worth knowing about.
    if (!APICallError.isInstance(cause)) Sentry.captureException(cause);
    if (own) {
      // Their key, their account: tell them what their provider said.
      if (status === 401 || status === 403)
        return fail("own_key_rejected", 502);
      if (status === 429) return fail("own_key_limit", 502);
      if (status === 400 || status === 404) return fail("own_key_model", 502);
      return fail("failed", 502);
    }
    // The free tier is one shared quota. When it runs out, say so plainly.
    return fail(status === 429 ? "busy" : "failed", status === 429 ? 503 : 502);
  }

  if (!text) {
    text =
      proposals.length > 0
        ? "I have prepared that for you. Confirm it below to save it."
        : "I could not come up with an answer to that. Try asking another way.";
  }

  const answer = {
    id: crypto.randomUUID(),
    thread_id: threadId,
    role: "assistant",
    content: text,
    proposal: proposals.length > 0 ? proposals : null,
    proposal_status: proposals.length > 0 ? "pending" : null,
    // Left out when there are none, so a database without the column yet
    // still saves ordinary replies.
    ...(sources.length > 0 ? { sources } : {}),
  };
  let answered = await supabase.from("messages").insert(answer);
  if (answered.error && sources.length > 0) {
    // A database that has not had the sources column added yet still gets
    // the reply. The links are lost, never the answer.
    const { sources: _left, ...plain } = answer;
    answered = await supabase.from("messages").insert(plain);
  }
  if (answered.error) {
    await undo();
    return fail("failed", 500);
  }

  await supabase
    .from("threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", threadId);

  // An answered message counts against the day, whatever happens to the
  // chat afterwards. One that got no answer was taken back out above.
  if (ledger) {
    await supabase
      .from("chat_usage")
      .insert(
        claim
          ? { own_key: false, reservation: claim }
          : { own_key: Boolean(own) },
      );
  }

  return reply(
    {
      ok: true,
      threadId,
      remainingToday: own ? null : Math.max(0, dailyLimit - usedToday),
    },
    200,
  );
}
