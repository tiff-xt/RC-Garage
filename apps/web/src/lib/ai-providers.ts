import { z } from "zod";

/*
 * The AI services a person can bring their own key for. Shared by the
 * Settings form in the browser and the chat route on the server.
 *
 * Model names go out of date. Re-check `defaultModel` against each
 * provider's model list from time to time; people can also type their own.
 */

export const aiProviderIds = ["groq", "openai", "anthropic", "google"] as const;
export type AiProviderId = (typeof aiProviderIds)[number];

export interface AiProvider {
  id: AiProviderId;
  label: string;
  /** Used when the person leaves the model field empty. */
  defaultModel: string;
  /** Where a person creates a key. Shown as plain text, not fetched. */
  keysPage: string;
}

export const aiProviders: Record<AiProviderId, AiProvider> = {
  groq: {
    id: "groq",
    label: "Groq",
    defaultModel: "openai/gpt-oss-120b",
    keysPage: "console.groq.com/keys",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    defaultModel: "gpt-6.1-terra",
    keysPage: "platform.openai.com/api-keys",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    defaultModel: "claude-haiku-5-5",
    keysPage: "platform.claude.com/settings/keys",
  },
  google: {
    id: "google",
    label: "Google Gemini",
    defaultModel: "gemini-3.6-flash",
    keysPage: "aistudio.google.com/apikey",
  },
};

/** A person's own key, as kept in their browser and sent with a message. */
export const ownKeySchema = z.object({
  provider: z.enum(aiProviderIds),
  // Keys are opaque. This only rules out an empty field or a pasted page.
  apiKey: z.string().trim().min(8).max(400).regex(/^\S+$/),
  model: z
    .string()
    .trim()
    .max(120)
    .regex(/^[\w./:-]*$/)
    .optional(),
});
export type OwnKey = z.infer<typeof ownKeySchema>;
