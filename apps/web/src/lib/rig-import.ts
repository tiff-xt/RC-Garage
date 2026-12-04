"use client";

import { fitImportText, sheetToText, type CheckedRig } from "@rc-fleets/core";
import { z } from "zod";
import type { ImportResponse } from "./import-types";
import { getOwnKey } from "./own-key";
import { getSupabase } from "./supabase";

/*
 * The browser's side of importing rigs from a list: reading a file into
 * text, asking the server to read the text, and keeping what came back
 * until the person has dealt with it.
 */

/** Files larger than this are not read. A list of rigs is far smaller. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const IMPORT_FILE_TYPES = ".csv,.tsv,.txt,.xlsx";

/** Thrown with a message that can be shown to the person as it is. */
export class ImportFileError extends Error {}

/** Reads a spreadsheet or text file into plain text, one row to a line. */
export async function readImportFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ImportFileError(
      "That file is too large. Use one under 5 MB, or paste the rows instead.",
    );
  }
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    try {
      // Only downloaded when a spreadsheet is actually chosen.
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sheets = await readXlsxFile(file);
      const several = sheets.length > 1;
      return sheets
        .map((sheet) =>
          sheetToText(sheet.data, several ? sheet.sheet : undefined),
        )
        .filter(Boolean)
        .join("\n\n");
    } catch {
      throw new ImportFileError(
        "That spreadsheet could not be read. Save it as .xlsx or .csv, or paste the rows instead.",
      );
    }
  }
  if (/\.(csv|tsv|txt)$/.test(name) || file.type.startsWith("text/")) {
    return file.text();
  }
  throw new ImportFileError(
    "That kind of file is not supported. Use .xlsx, .csv or .txt, or paste the rows instead.",
  );
}

const responseSchema = z.union([
  z.object({ ok: z.literal(true), rigs: z.array(z.custom<CheckedRig>()) }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);

/** Sends the list to be read. The text is cut to the limit first. */
export async function requestImport(text: string): Promise<ImportResponse> {
  const supabase = getSupabase();
  const session = supabase ? await supabase.auth.getSession() : null;
  const token = session?.data.session?.access_token;
  if (!token) return { ok: false, error: "not_signed_in" };
  try {
    const response = await fetch("/api/import", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        text: fitImportText(text).text,
        // A saved key of the person's own rides along and is used just once.
        ownKey: getOwnKey() ?? undefined,
      }),
    });
    const parsed = responseSchema.safeParse(await response.json());
    return parsed.success
      ? (parsed.data as ImportResponse)
      : { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "failed" };
  }
}

/**
 * How many imports this account has made on the shared key. Null when that
 * cannot be told, such as before the feature's table exists.
 */
export async function freeImportsUsed(): Promise<number | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { count, error } = await supabase
    .from("garage_imports")
    .select("id", { count: "exact", head: true })
    .eq("own_key", false)
    .eq("pending", false);
  return error ? null : (count ?? 0);
}

/*
 * A read list is kept in this browser until its rigs are added or thrown
 * away. Reading uses up the free import, so closing the page by mistake
 * must not lose the result.
 */
const draftKey = (userId: string) => `rc-fleets:import-draft:${userId}`;

export function loadImportDraft(userId: string): CheckedRig[] | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as CheckedRig[])
      : null;
  } catch {
    return null;
  }
}

export function saveImportDraft(userId: string, rigs: CheckedRig[]): void {
  try {
    localStorage.setItem(draftKey(userId), JSON.stringify(rigs));
  } catch {
    // The review still works for this visit.
  }
}

export function clearImportDraft(userId: string): void {
  try {
    localStorage.removeItem(draftKey(userId));
  } catch {
    // Nothing to clear.
  }
}
