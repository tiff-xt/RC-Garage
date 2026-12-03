import { z } from "zod";
import { getSupabase } from "./supabase";

/*
 * Photo galleries for rigs. Photos are for signed-in people only: the files
 * live in a private Supabase Storage bucket and a `vehicle_photos` row
 * records which rig each belongs to. Guest mode keeps its data in browser
 * storage, which is too small for images.
 */

const BUCKET = "rig-photos";
/** How long a link to a private photo stays valid, in seconds. */
const LINK_LIFETIME = 60 * 60;
/** Longest edge of a stored photo, in pixels. */
const MAX_EDGE = 1600;

export const MAX_PHOTOS_PER_RIG = 12;

export interface RigPhoto {
  id: string;
  path: string;
  width: number;
  height: number;
  /** What the photo shows, in the owner's words. Empty when not captioned. */
  caption: string;
  /** The day it was taken, as yyyy-mm-dd. */
  takenOn: string;
  /** Short-lived link to the image, or null if it could not be created. */
  url: string | null;
}

export const MAX_CAPTION_LENGTH = 200;

const photoRows = z.array(
  z.object({
    id: z.string(),
    path: z.string(),
    width: z.number(),
    height: z.number(),
    created_at: z.string(),
    // Missing until the photo captions migration has been applied.
    caption: z.string().nullish(),
    taken_on: z.string().nullish(),
  }),
);

/** A yyyy-mm-dd day in local time. */
function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * True when every word typed appears in the photo's caption or its date,
 * written out, so "new body", "2025" and "december" all find things.
 */
export function photoMatches(photo: RigPhoto, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const [year = 0, month = 1, day = 1] = photo.takenOn.split("-").map(Number);
  const written = new Date(year, month - 1, day).toLocaleDateString("en-US", {
    dateStyle: "long",
  });
  const text = `${photo.caption} ${photo.takenOn} ${written}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/** A rig's photos, newest first by the day taken, each with a fresh link. */
export async function listPhotos(vehicleId: string): Promise<RigPhoto[]> {
  const supabase = client();
  const { data, error } = await supabase
    .from("vehicle_photos")
    // Every column, so this keeps working whether or not the caption
    // columns exist yet.
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load photos: ${error.message}`);

  const rows = photoRows
    .parse(data)
    .map((row) => ({
      id: row.id,
      path: row.path,
      width: row.width,
      height: row.height,
      caption: row.caption ?? "",
      // Only the day part, in case a time is sent along with it.
      takenOn: row.taken_on?.slice(0, 10) ?? localDay(new Date(row.created_at)),
      createdAt: row.created_at,
    }))
    .sort(
      (a, b) =>
        b.takenOn.localeCompare(a.takenOn) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  if (rows.length === 0) return [];

  const signed = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((row) => row.path),
    LINK_LIFETIME,
  );
  const urls = new Map(
    (signed.data ?? []).map((item) => [item.path, item.signedUrl]),
  );
  return rows.map((row) => ({
    id: row.id,
    path: row.path,
    width: row.width,
    height: row.height,
    caption: row.caption,
    takenOn: row.takenOn,
    url: urls.get(row.path) ?? null,
  }));
}

const coverRows = z.array(
  z.object({ vehicle_id: z.string(), path: z.string() }),
);

/**
 * One photo per rig for the garage cards: the first one added. Returns a
 * link for each rig that has photos, keyed by the rig's id.
 */
export async function listCovers(): Promise<Map<string, string>> {
  const supabase = client();
  const { data, error } = await supabase
    .from("vehicle_photos")
    .select("vehicle_id, path")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load photos: ${error.message}`);

  const firstPath = new Map<string, string>();
  for (const row of coverRows.parse(data)) {
    if (!firstPath.has(row.vehicle_id)) firstPath.set(row.vehicle_id, row.path);
  }
  if (firstPath.size === 0) return new Map();

  // One request signs every link.
  const signed = await supabase.storage
    .from(BUCKET)
    .createSignedUrls([...firstPath.values()], LINK_LIFETIME);
  const urls = new Map(
    (signed.data ?? []).map((item) => [item.path, item.signedUrl]),
  );
  const covers = new Map<string, string>();
  for (const [vehicleId, path] of firstPath) {
    const url = urls.get(path);
    if (url) covers.set(vehicleId, url);
  }
  return covers;
}

interface PreparedImage {
  blob: Blob;
  width: number;
  height: number;
  extension: "webp" | "jpg";
}

/**
 * Shrinks a photo in the browser before it is uploaded, so a phone picture
 * of several megabytes becomes a few hundred kilobytes. This is what keeps
 * galleries inside the free storage allowance.
 */
async function prepareImage(file: File): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot process images.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, type, 0.82);
    });
  // Browsers that cannot write WebP hand back a PNG instead, so check.
  const webp = await toBlob("image/webp");
  if (webp?.type === "image/webp") {
    return { blob: webp, width, height, extension: "webp" };
  }
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("This browser cannot process images.");
  return { blob: jpeg, width, height, extension: "jpg" };
}

/**
 * Uploads one photo for a rig. The file goes into a folder named after the
 * owner, which is what the storage access rules check.
 */
export async function uploadPhoto(
  ownerId: string,
  vehicleId: string,
  file: File,
): Promise<void> {
  const supabase = client();
  const image = await prepareImage(file);
  const id = crypto.randomUUID();
  const path = `${ownerId}/${vehicleId}/${id}.${image.extension}`;

  const upload = await supabase.storage
    .from(BUCKET)
    .upload(path, await image.blob.arrayBuffer(), {
      contentType: image.blob.type,
      cacheControl: "31536000",
    });
  if (upload.error) {
    throw new Error(`Could not upload the photo: ${upload.error.message}`);
  }

  const { error } = await supabase.from("vehicle_photos").insert({
    id,
    vehicle_id: vehicleId,
    path,
    width: image.width,
    height: image.height,
  });
  if (error) {
    // Do not leave a file behind that no record points to.
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(`Could not save the photo: ${error.message}`);
  }

  // Date the photo by when the file was last changed, which for a picture
  // straight off a phone is when it was taken. A separate step, and allowed
  // to fail, so uploads keep working before the caption columns exist.
  const taken = new Date(file.lastModified);
  if (!Number.isNaN(taken.getTime()) && taken.getTime() <= Date.now()) {
    await supabase
      .from("vehicle_photos")
      .update({ taken_on: localDay(taken) })
      .eq("id", id);
  }
}

/** Saves a photo's caption and date. */
export async function updatePhoto(
  photo: RigPhoto,
  changes: { caption: string; takenOn: string },
): Promise<void> {
  const caption = changes.caption.trim().slice(0, MAX_CAPTION_LENGTH);
  const { error } = await client()
    .from("vehicle_photos")
    .update({
      caption: caption === "" ? null : caption,
      taken_on: changes.takenOn,
    })
    .eq("id", photo.id);
  if (error) throw new Error(`Could not save the photo: ${error.message}`);
}

export async function deletePhoto(photo: RigPhoto): Promise<void> {
  const supabase = client();
  const { error } = await supabase
    .from("vehicle_photos")
    .delete()
    .eq("id", photo.id);
  if (error) throw new Error(`Could not delete the photo: ${error.message}`);
  await supabase.storage.from(BUCKET).remove([photo.path]);
}

/**
 * Removes the stored files for every photo of a rig. Call this before the
 * rig itself is deleted: the database then removes the photo records along
 * with the rig. Does nothing when Supabase is not configured.
 */
export async function deletePhotoFilesForVehicle(
  vehicleId: string,
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { data, error } = await supabase
    .from("vehicle_photos")
    .select("path")
    .eq("vehicle_id", vehicleId);
  if (error) return;
  const paths = z
    .array(z.object({ path: z.string() }))
    .parse(data)
    .map((row) => row.path);
  if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
}
