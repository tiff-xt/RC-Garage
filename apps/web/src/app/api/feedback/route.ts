import { brand } from "@rc-fleets/core";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { z } from "zod";
import { feedbackSchema } from "@/lib/feedback";
import {
  FEEDBACK_EMAILS_PER_DAY,
  feedbackEmail,
  sendFeedbackEmail,
} from "@/lib/feedback-email";

/*
 * Saves a piece of feedback and emails the owner about it.
 *
 * The row is saved as the sender (their sign-in token, or as a guest), so
 * the table's own rules apply exactly as when the browser saved it. The
 * email goes out after the response, so a slow email service never holds
 * up the person sending feedback.
 */

const body = feedbackSchema.extend({
  page: z.string().max(200).default(""),
  device: z.string().max(400).default(""),
});

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const input = parsed.data;

  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(token
      ? { global: { headers: { Authorization: `Bearer ${token}` } } }
      : {}),
  });

  const { error } = await supabase.from("feedback").insert({
    kind: input.kind,
    message: input.message,
    email: input.email || null,
    page: input.page,
    device: input.device,
  });
  if (error) {
    return Response.json({ error: "failed" }, { status: 502 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    after(async () => {
      try {
        // Past the day's cap, the feedback is saved but not emailed, so a
        // flood cannot use up the quota sign-in emails depend on.
        const counted = await supabase.rpc("feedback_today");
        const today: unknown = counted.data;
        if (typeof today === "number" && today > FEEDBACK_EMAILS_PER_DAY) {
          return;
        }
        const account = token
          ? (await supabase.auth.getUser(token)).data.user
          : null;
        await sendFeedbackEmail(
          feedbackEmail(input, {
            page: input.page,
            device: input.device,
            accountEmail: account?.email ?? null,
          }),
          {
            apiKey,
            to: process.env.FEEDBACK_EMAIL_TO ?? brand.legal.contactEmail,
            from:
              process.env.FEEDBACK_EMAIL_FROM ??
              `${brand.name} <feedback@rcfleets.com>`,
          },
        );
      } catch (cause) {
        // The feedback is saved either way; a failed email is worth knowing.
        Sentry.captureException(cause);
      }
    });
  }

  return Response.json({ ok: true });
}
