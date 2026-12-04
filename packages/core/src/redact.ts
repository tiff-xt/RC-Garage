/*
 * Removes secrets and personal details from text before it leaves the site
 * in an error report. Error messages and stack traces can carry what a
 * person typed or a key they pasted, so everything is passed through here.
 */

const patterns: [RegExp, string][] = [
  // AI keys: OpenAI and Anthropic (sk-...), Groq (gsk_...), Google (AIza...).
  [/\b(?:sk|gsk|rk|pk)[-_][A-Za-z0-9_-]{12,}/g, "[key]"],
  [/\bAIza[A-Za-z0-9_-]{20,}/g, "[key]"],
  // Sign-in tokens (three dot-separated base64 parts).
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, "[token]"],
  // "Bearer abc..." and key=... style values.
  [/\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [token]"],
  [
    /\b(api[_-]?key|apikey|token|access_token|refresh_token|password|secret)(["']?\s*[:=]\s*["']?)[^\s"'&,}]+/gi,
    "$1$2[hidden]",
  ],
  // Email addresses.
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  // Private share links.
  [/(\/shared\/)[A-Za-z0-9_-]{6,}/g, "$1[link]"],
];

/** The text with keys, tokens, passwords, emails and share links hidden. */
export function redactText(text: string): string {
  let out = text;
  for (const [pattern, replacement] of patterns) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Keys whose values are never sent, whatever they hold. */
const dropped = new Set([
  "cookies",
  "headers",
  "data",
  "query_string",
  "user",
  "body",
  "apikey",
  "apiKey",
  "authorization",
  "password",
  "requestBodyValues",
  "requestHeaders",
  "responseBody",
  "responseHeaders",
  "messages",
  "prompt",
]);

/**
 * A copy of a report with every string redacted and request details, user
 * details and bodies left out. Depth-limited, so a strange object cannot
 * hang the page.
 */
export function redactReport<T>(value: T, depth = 0): T {
  if (typeof value === "string") return redactText(value) as T;
  if (depth > 12 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item: unknown) => redactReport(item, depth + 1)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (dropped.has(key)) continue;
    out[key] = redactReport(item, depth + 1);
  }
  return out as T;
}
