import { z } from "zod";
import { getSupabase } from "./supabase";

/*
 * Feedback from the people using the app. Anyone can send it, signed in or
 * not. It lands in the `feedback` table, which nobody can read through the
 * app: it is read in the Supabase dashboard, and each one is emailed to the
 * owner (see `feedback-email.ts`).
 */

export const feedbackKinds = [
  { value: "bug", label: "Something is broken" },
  { value: "idea", label: "An idea or a missing feature" },
  { value: "other", label: "Something else" },
] as const;

export const feedbackSchema = z.object({
  kind: z.enum(["bug", "idea", "other"]),
  message: z.string().trim().min(3).max(4000),
  /** Only asked of guests, who have no account to reply to. */
  email: z.union([z.literal(""), z.email().max(200)]).optional(),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

export const feedbackAvailable = () => getSupabase() !== null;

/**
 * Sends feedback, with the kind of page it was sent from. The server saves
 * it as the sender and emails the owner about it.
 */
export async function sendFeedback(
  input: FeedbackInput,
  page: string,
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Feedback is not set up.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      ...input,
      page,
      // Helps to reproduce a bug: which browser and screen size.
      device:
        `${navigator.userAgent} | ${String(window.innerWidth)}x${String(window.innerHeight)}`.slice(
          0,
          400,
        ),
    }),
  });
  if (!response.ok) {
    throw new Error(`Could not send feedback (${String(response.status)}).`);
  }
}
