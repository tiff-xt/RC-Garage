import type { FeedbackInput } from "./feedback";

/*
 * Emails the owner when feedback comes in, through Resend's free plan.
 * Server only. Off unless RESEND_API_KEY is set.
 *
 * Resend's free daily quota is shared with the sign-in and password-reset
 * emails, so feedback emails stop for the day after FEEDBACK_EMAILS_PER_DAY.
 * The feedback is still saved and can be read in the Supabase dashboard.
 */

export const FEEDBACK_EMAILS_PER_DAY = 30;

const kindNames: Record<FeedbackInput["kind"], string> = {
  bug: "Bug",
  idea: "Idea",
  other: "Feedback",
};

export interface FeedbackEmail {
  subject: string;
  text: string;
  replyTo: string | null;
}

/** The email for one piece of feedback. Plain text, so nothing in it runs. */
export function feedbackEmail(
  input: FeedbackInput,
  details: {
    page: string;
    device: string;
    /** The sender's account email, when they were signed in. */
    accountEmail: string | null;
  },
): FeedbackEmail {
  const firstLine = input.message.replace(/\s+/g, " ").trim();
  const preview =
    firstLine.length > 60 ? `${firstLine.slice(0, 59)}…` : firstLine;
  const from = details.accountEmail
    ? `Signed in as ${details.accountEmail}`
    : input.email
      ? `Guest, reply to ${input.email}`
      : "Guest, no reply address";
  return {
    subject: `RC Fleets ${kindNames[input.kind].toLowerCase()}: ${preview}`,
    text: [
      `${kindNames[input.kind]} from ${from}`,
      "",
      input.message,
      "",
      "---",
      `Page: ${details.page || "unknown"}`,
      `Device: ${details.device || "unknown"}`,
      "",
      "All feedback is in Supabase under Table Editor > feedback.",
    ].join("\n"),
    replyTo: details.accountEmail ?? (input.email || null),
  };
}

/** Sends it. Throws when Resend refuses, so the caller can report it. */
export async function sendFeedbackEmail(
  email: FeedbackEmail,
  { apiKey, to, from }: { apiKey: string; to: string; from: string },
): Promise<void> {
  const response = await fetch(
    process.env.RESEND_API_URL ?? "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: email.subject,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) {
    throw new Error(`Resend answered ${String(response.status)}`);
  }
}
