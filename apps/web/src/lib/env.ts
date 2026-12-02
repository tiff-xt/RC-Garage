import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: optionalString,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalString,
  GROQ_API_KEY: optionalString,
  GROQ_MODEL: optionalString,
  GROQ_BASE_URL: optionalString,
  CHAT_DAILY_LIMIT: optionalString,
});

/** Validated environment. Fails fast at startup if a value is malformed. */
export const env = envSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GROQ_MODEL: process.env.GROQ_MODEL,
  GROQ_BASE_URL: process.env.GROQ_BASE_URL,
  CHAT_DAILY_LIMIT: process.env.CHAT_DAILY_LIMIT,
});

/** Which optional services are configured. The UI uses this to degrade gracefully. */
export const features = {
  accounts: Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
  // Chat needs both a model key and accounts, since it works on a garage
  // saved to an account.
  assistant: Boolean(
    env.GROQ_API_KEY &&
    env.NEXT_PUBLIC_SUPABASE_URL &&
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
} as const;
