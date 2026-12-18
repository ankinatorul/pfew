import type { SupabaseClient } from "@supabase/supabase-js";
import {
  emptyPersonalPrep,
  personalPrepSchema,
  type PrepSnapshot,
} from "./personal-prep";

// The trip must already have been authorized through the session/RLS client.
export async function loadPersonalPrep(
  db: SupabaseClient,
  tripId: string,
  userId: string,
): Promise<{
  snapshot: PrepSnapshot;
  ready: boolean;
}> {
  const { data, error } = await db
    .from("personal_trip_prep")
    .select("revision,state")
    .eq("trip_id", tripId)
    .eq("user_id", userId)
    .maybeSingle();
  const parsed = data ? personalPrepSchema.safeParse(data.state) : null;
  return {
    snapshot: parsed?.success
      ? { revision: data!.revision, state: parsed.data }
      : { revision: -1, state: emptyPersonalPrep() },
    ready: !error && (!data || !!parsed?.success),
  };
}
