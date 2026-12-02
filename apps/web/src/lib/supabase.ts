import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True when the project URL and publishable key are both set. */
export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | undefined;

/**
 * The Supabase client for this browser tab, or null when Supabase is not
 * configured or the code is running on the server. The session is kept in
 * the browser, which suits an app whose screens all render on the client.
 */
export function getSupabase(): SupabaseClient | null {
  if (!url || !key || typeof window === "undefined") return null;
  return (client ??= createClient(url, key));
}
