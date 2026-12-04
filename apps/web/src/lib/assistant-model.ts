import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel, ToolSet } from "ai";
import { aiProviders, type OwnKey } from "./ai-providers";
import { env } from "./env";

/*
 * Picks the model for one chat reply. Server only.
 *
 * With no key of their own, a person uses the site's shared Groq key. With
 * their own key the reply is made, and billed, on their account with the
 * provider they chose. Their key is used for this one call and never stored
 * or logged.
 */

/** GROQ_BASE_URL exists so tests can point at a stand-in. */
const groqBase = env.GROQ_BASE_URL ? { baseURL: env.GROQ_BASE_URL } : {};

export function sharedModel(apiKey: string): LanguageModel {
  return createGroq({ apiKey, ...groqBase })(
    env.GROQ_MODEL ?? aiProviders.groq.defaultModel,
  );
}

export function ownModel(own: OwnKey): LanguageModel {
  const apiKey = own.apiKey;
  const model = ownModelId(own);
  switch (own.provider) {
    case "groq":
      return createGroq({ apiKey, ...groqBase })(model);
    case "openai":
      return createOpenAI({ apiKey })(model);
    case "anthropic":
      return createAnthropic({ apiKey })(model);
    case "google":
      return createGoogleGenerativeAI({ apiKey })(model);
  }
}

/** How many searches one reply may run. Generous: the person pays for it. */
export const OWN_SEARCHES_PER_REPLY = 5;

/** The model a person's own key will use. */
function ownModelId(own: OwnKey): string {
  return own.model || aiProviders[own.provider].defaultModel;
}

/**
 * Whether a person's own key can search the web. Every provider here can,
 * on its own account; on Groq only the gpt-oss models have the tool.
 */
export function ownCanSearch(own: OwnKey): boolean {
  return (
    own.provider !== "groq" || ownModelId(own).startsWith("openai/gpt-oss")
  );
}

/**
 * The provider's own web search tool for a person's own key, or nothing.
 * It runs on the provider's side and is billed to them, never to the site.
 * The shared key never gets one.
 */
export function ownSearchTools(own: OwnKey): ToolSet {
  if (!ownCanSearch(own)) return {};
  const apiKey = own.apiKey;
  switch (own.provider) {
    case "groq":
      return {
        browser_search: createGroq({ apiKey, ...groqBase }).tools.browserSearch(
          {},
        ),
      };
    case "openai":
      return {
        web_search: createOpenAI({ apiKey }).tools.webSearch({
          searchContextSize: "high",
        }),
      };
    case "anthropic":
      return {
        web_search: createAnthropic({ apiKey }).tools.webSearch_20260318({
          maxUses: OWN_SEARCHES_PER_REPLY,
        }),
      };
    case "google":
      return {
        google_search: createGoogleGenerativeAI({ apiKey }).tools.googleSearch(
          {},
        ),
      };
  }
}
