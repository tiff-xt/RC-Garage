import { eventTypeSchema, vehicleTypeSchema } from "@rc-fleets/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/*
 * Reading a rig through its public share link. Works for anyone, signed in
 * or not: the database hands back only what the owner chose to share, and
 * only to someone holding the link's token. Used in the browser and, for
 * the page title, on the server.
 */

const BUCKET = "rig-photos";
const LINK_LIFETIME = 60 * 60;

const moment = z.string().transform((value) => new Date(value).toISOString());

const sharedRigSchema = z.object({
  name: z.string(),
  type: vehicleTypeSchema,
  make: z.string().nullable(),
  model: z.string().nullable(),
  specs: z.record(z.string(), z.string()),
  parts: z.array(
    z.object({
      slot: z.string(),
      name: z.string(),
      // Missing until the part brands migration has been applied.
      brand: z.string().nullish(),
      installed_at: moment,
    }),
  ),
  photos: z.array(
    z.object({ path: z.string(), width: z.number(), height: z.number() }),
  ),
  /** Null when the owner chose not to share the history. */
  history: z
    .array(
      z.object({
        id: z.string(),
        type: eventTypeSchema,
        summary: z.string(),
        detail: z.string().nullable(),
        before: z.string().nullable(),
        after: z.string().nullable(),
        occurred_at: moment,
      }),
    )
    .nullable(),
});
export type SharedRig = z.infer<typeof sharedRigSchema>;

/** A share token is 32 hex characters. Anything else is not worth asking. */
export function isShareToken(value: string): boolean {
  return /^[0-9a-f]{32}$/.test(value);
}

/** The shared rig, or null when the link is wrong or sharing is off. */
export async function fetchSharedRig(
  supabase: SupabaseClient,
  token: string,
): Promise<SharedRig | null> {
  if (!isShareToken(token)) return null;
  const result = await supabase.rpc("get_shared_rig", { share_token: token });
  if (result.error) {
    throw new Error(`Could not load the rig: ${result.error.message}`);
  }
  const data: unknown = result.data;
  if (data === null) return null;
  return sharedRigSchema.parse(data);
}

export interface SharedPhoto {
  url: string;
  width: number;
  height: number;
}

/** Short-lived links to a shared rig's photos. Skips any that fail. */
export async function signSharedPhotos(
  supabase: SupabaseClient,
  photos: SharedRig["photos"],
): Promise<SharedPhoto[]> {
  if (photos.length === 0) return [];
  const signed = await supabase.storage.from(BUCKET).createSignedUrls(
    photos.map((photo) => photo.path),
    LINK_LIFETIME,
  );
  const urls = new Map(
    (signed.data ?? []).map((item) => [item.path, item.signedUrl]),
  );
  return photos.flatMap((photo) => {
    const url = urls.get(photo.path);
    return url ? [{ url, width: photo.width, height: photo.height }] : [];
  });
}
