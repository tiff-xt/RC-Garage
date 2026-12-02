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
  /** Short-lived link to the image, or null if it could not be created. */
  url: string | null;
}

const photoRows = z.array(
  z.object({
    id: z.string(),
    path: z.string(),
    width: z.number(),
    height: z.number(),
  }),
);

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/** A rig's photos, oldest first, each with a fresh link. */
export async function listPhotos(vehicleId: string): Promise<RigPhoto[]> {
  const supabase = client();
  const { data, error } = await supabase
    .from("vehicle_photos")
    .select("id, path, width, height")
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load photos: ${error.message}`);

  const rows = photoRows.parse(data);
  if (rows.length === 0) return [];

  const signed = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((row) => row.path),
    LINK_LIFETIME,
  );
  const urls = new Map(
    (signed.data ?? []).map((item) => [item.path, item.signedUrl]),
  );
  return rows.map((row) => ({ ...row, url: urls.get(row.path) ?? null }));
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
    .select("id, path, width, height")
    .eq("vehicle_id", vehicleId);
  if (error) return;
  const paths = photoRows.parse(data).map((row) => row.path);
  if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
}
