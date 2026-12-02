import { z } from "zod";
import { getSupabase } from "./supabase";

/*
 * Turning a rig's public share link on and off. Owner only: the database's
 * access rules refuse anyone else.
 */

export interface RigShare {
  token: string;
  includeHistory: boolean;
}

const shareRows = z.array(
  z.object({ token: z.string(), include_history: z.boolean() }),
);

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

/** The rig's share link details, or null when it is not shared. */
export async function getShare(vehicleId: string): Promise<RigShare | null> {
  const { data, error } = await client()
    .from("vehicle_shares")
    .select("token, include_history")
    .eq("vehicle_id", vehicleId);
  if (error) throw new Error(`Could not load sharing: ${error.message}`);
  const row = shareRows.parse(data)[0];
  return row ? { token: row.token, includeHistory: row.include_history } : null;
}

/** Shares the rig. The database makes the link's random token. */
export async function startSharing(vehicleId: string): Promise<RigShare> {
  const { error } = await client()
    .from("vehicle_shares")
    .insert({ vehicle_id: vehicleId });
  if (error) throw new Error(`Could not share the rig: ${error.message}`);
  const share = await getShare(vehicleId);
  if (!share) throw new Error("Could not share the rig.");
  return share;
}

export async function setIncludeHistory(
  vehicleId: string,
  includeHistory: boolean,
): Promise<void> {
  const { error } = await client()
    .from("vehicle_shares")
    .update({ include_history: includeHistory })
    .eq("vehicle_id", vehicleId);
  if (error) throw new Error(`Could not update sharing: ${error.message}`);
}

/** Stops sharing. The old link stops working and is never reused. */
export async function stopSharing(vehicleId: string): Promise<void> {
  const { error } = await client()
    .from("vehicle_shares")
    .delete()
    .eq("vehicle_id", vehicleId);
  if (error) throw new Error(`Could not stop sharing: ${error.message}`);
}

/** The address to send to someone. */
export function shareUrl(token: string): string {
  return `${window.location.origin}/shared/${token}`;
}
