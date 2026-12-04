import { clearCachedGarages } from "./garage-cache";
import { removeOwnKey } from "./own-key";
import { getSupabase } from "./supabase";

const BUCKET = "rig-photos";

/** Every photo file in a person's folder, however it got there. */
async function photoFiles(userId: string): Promise<string[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const bucket = supabase.storage.from(BUCKET);
  const top = await bucket.list(userId, { limit: 1000 });
  const paths: string[] = [];
  for (const entry of top.data ?? []) {
    const path = `${userId}/${entry.name}`;
    // A folder has no id. Files sit one folder down, one folder for each rig.
    if (entry.id !== null) {
      paths.push(path);
      continue;
    }
    const inside = await bucket.list(path, { limit: 1000 });
    for (const file of inside.data ?? []) paths.push(`${path}/${file.name}`);
  }
  return paths;
}

/** Forgets what this browser kept for the account. */
function forgetLocally(userId: string): void {
  clearCachedGarages();
  removeOwnKey();
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("rc-fleets:") && key.includes(userId)) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage can be blocked. There is nothing kept to forget then.
  }
}

/**
 * Deletes the signed-in person's account and everything in it, then signs
 * this browser out. Returns false, having deleted nothing from the account,
 * when it could not be done.
 */
export async function deleteAccount(userId: string): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  try {
    // Photo files first: once the account is gone, nothing may touch them.
    const files = await photoFiles(userId);
    for (let start = 0; start < files.length; start += 100) {
      await supabase.storage
        .from(BUCKET)
        .remove(files.slice(start, start + 100));
    }
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return false;
  } catch {
    return false;
  }
  forgetLocally(userId);
  // The account no longer exists, so only this browser needs signing out.
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return true;
}
