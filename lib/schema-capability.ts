import type { SupabaseClient } from "@supabase/supabase-js";

export type SchemaCapability =
  | "collaboration_version"
  | "booking_payment_options_version"
  | "destination_order_version"
  | "destination_management_version"
  | "reusable_sharing_version";

type Result = { data: unknown; error: unknown };

// Capability markers are constant `select 1` functions added by migrations.
// Once one reports available it stays available for the life of the process,
// so successful probes are remembered and never cost another round trip.
// Failures are not remembered, so a migration applied later is picked up.
const available = new Map<SchemaCapability, Result>();

export async function schemaCapability(
  db: SupabaseClient,
  name: SchemaCapability,
): Promise<Result> {
  const known = available.get(name);
  if (known) return known;
  const result: Result = await db.rpc(name);
  if (!result.error && result.data === 1 && process.env.NODE_ENV !== "test")
    available.set(name, { data: 1, error: null });
  return result;
}
