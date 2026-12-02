import type { SupabaseClient } from "@supabase/supabase-js";
import type { GarageBackend } from "./remote-repository";

/**
 * Connects the garage repository to a Supabase project. Reads use the Data
 * API, writes go through the `apply_garage_ops` database function, and the
 * access rules in `supabase/0001_init.sql` limit both to the signed-in
 * person's own rows.
 */
export function createSupabaseBackend(client: SupabaseClient): GarageBackend {
  return {
    async select(table, where = {}) {
      let query = client.from(table).select("*");
      for (const [column, value] of Object.entries(where)) {
        query = query.eq(column, value);
      }
      const { data, error } = await query;
      if (error) {
        throw new Error(`Could not read ${table}: ${error.message}`);
      }
      return data as unknown[];
    },

    async applyOps(ops) {
      const { error } = await client.rpc("apply_garage_ops", { ops });
      if (error) {
        throw new Error(`Could not save changes: ${error.message}`);
      }
    },
  };
}
