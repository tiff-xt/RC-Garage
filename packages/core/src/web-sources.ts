import { z } from "zod";

/*
 * The web pages a reply was built from, when the person's own key searched.
 *
 * These come from the provider's search results, never from the model's
 * written text, so a link shown under a reply is one the search really
 * returned. A model can misquote a page; it cannot invent one here.
 */

export interface WebSource {
  url: string;
  /** The page title, or null when the provider gave none. */
  title: string | null;
}

/** Enough to check the answer without burying it. */
export const MAX_SOURCES = 6;
const MAX_TITLE = 160;
const MAX_URL = 2000;

export const webSourcesSchema = z
  .array(
    z.object({
      url: z
        .string()
        .max(MAX_URL)
        .refine((url) => /^https?:\/\//i.test(url)),
      title: z.string().max(MAX_TITLE).nullable(),
    }),
  )
  .max(MAX_SOURCES);

/** What this reads from each step of a reply. Shaped like the AI SDK's. */
export interface SourceStep {
  sources: readonly {
    sourceType: string;
    url?: string;
    title?: string;
    providerMetadata?: unknown;
  }[];
  response?: { body?: unknown };
}

/** Only ordinary web links: nothing a click could run. */
function cleanUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > MAX_URL) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function cleanTitle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const title = raw.replace(/\s+/g, " ").trim();
  if (!title) return null;
  return title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1)}…` : title;
}

/** Whether Anthropic marked this source as quoted in the answer. */
function isCited(providerMetadata: unknown): boolean {
  const anthropic = z
    .object({ anthropic: z.object({ citedText: z.string() }) })
    .safeParse(providerMetadata);
  return anthropic.success;
}

/**
 * Groq's search runs on its side and the AI SDK does not pass the results
 * on, so they are read from the raw response it keeps.
 */
const groqBody = z.object({
  choices: z.array(
    z.object({
      message: z.object({
        executed_tools: z
          .array(
            z.object({
              search_results: z
                .object({
                  results: z
                    .array(z.object({ url: z.unknown(), title: z.unknown() }))
                    .optional(),
                })
                .nullish(),
            }),
          )
          .nullish(),
      }),
    }),
  ),
});

function groqSources(body: unknown): { url: unknown; title: unknown }[] {
  const parsed = groqBody.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.choices.flatMap((choice) =>
    (choice.message.executed_tools ?? []).flatMap(
      (tool) => tool.search_results?.results ?? [],
    ),
  );
}

/**
 * The pages behind a reply, most relevant first, without repeats. Where the
 * provider says which pages the answer quoted, only those are kept, so the
 * list never suggests a page backed the answer when it did not.
 */
export function collectSources(steps: readonly SourceStep[]): WebSource[] {
  const cited: { url: unknown; title: unknown }[] = [];
  const found: { url: unknown; title: unknown }[] = [];
  for (const step of steps) {
    for (const source of step.sources) {
      if (source.sourceType !== "url") continue;
      (isCited(source.providerMetadata) ? cited : found).push({
        url: source.url,
        title: source.title,
      });
    }
    found.push(...groqSources(step.response?.body));
  }

  const seen = new Set<string>();
  const out: WebSource[] = [];
  for (const source of cited.length > 0 ? cited : found) {
    const url = cleanUrl(source.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({ url, title: cleanTitle(source.title) });
    if (out.length === MAX_SOURCES) break;
  }
  return out;
}

/**
 * Some models write citation marks like 【3†L10-L15】 that mean nothing to a
 * reader. The links themselves are shown under the reply instead.
 */
export function stripCitationMarks(text: string): string {
  return text
    .replace(/【[^】]{0,40}】/g, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim();
}

/** The site's name for a link with no title: "traxxas.com". */
export function sourceSite(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
