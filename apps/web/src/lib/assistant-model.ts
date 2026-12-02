import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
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
  const model = own.model || aiProviders[own.provider].defaultModel;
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
