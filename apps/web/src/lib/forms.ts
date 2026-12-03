import { ZodError } from "zod";

export type FieldErrors = Partial<Record<string, string>>;

export interface FormStatusState {
  tone: "success" | "error" | "info";
  message: string;
}

/**
 * Turns a validation failure into plain-language messages per field. Returns
 * null when the error is not a validation error, so callers can rethrow.
 */
export function fieldErrorsFrom(
  error: unknown,
  messages: Record<string, string>,
): FieldErrors | null {
  if (!(error instanceof ZodError)) return null;
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && messages[field]) {
      fieldErrors[field] = messages[field];
    }
  }
  return fieldErrors;
}

/** Reads a text field from submitted form data. */
export function textValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/**
 * A price field's value: empty when left blank, otherwise a number. Text
 * that is not a number becomes NaN, which validation then rejects.
 */
export function priceValue(formData: FormData, key: string): number | "" {
  const raw = textValue(formData, key).trim();
  return raw === "" ? "" : Number(raw);
}
