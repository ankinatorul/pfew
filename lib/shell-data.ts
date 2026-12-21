import { cache } from "react";
import { lifecycle, type Trip } from "./domain";
import { finalizedTrips } from "./finalized-trips";
import { supabase } from "./supabase";
import type { TripCard } from "./trip-collection";

// Called only with the verified session's ID. RLS remains the access boundary.
export const shellTrips = cache(
  async (
    userId: string,
  ): Promise<{ trips: TripCard[]; unavailable: boolean }> => {
    try {
      const db = await supabase();
      const { data, error } = await finalizedTrips(
        db,
        "id,name,start_date,end_date,timezone,travelers,style,owner_id",
      );
      if (error) return { trips: [], unavailable: true };
      const rows = (data || []) as Trip[];
      const ownedTripIds = new Set(
        rows.filter((trip) => trip.owner_id === userId).map((trip) => trip.id),
      );
      const sharedTripIds = rows
        .filter((trip) => trip.owner_id !== userId)
        .map((trip) => trip.id);
      // Fetch shared roles in one round trip instead of one query per trip.
      let roles: {
        trip_id: string;
        role: string;
        revoked_at: string | null;
      }[] = [];
      if (sharedTripIds.length) {
        let members = await db
          .from("trip_members")
          .select("trip_id,role,revoked_at")
          .eq("user_id", userId)
          .in("trip_id", sharedTripIds);
        if (members.error && ["42703", "PGRST204"].includes(members.error.code)) {
          const legacyMembers = await db
            .from("trip_members")
            .select("trip_id,role")
            .eq("user_id", userId)
            .in("trip_id", sharedTripIds);
          if (!legacyMembers.error)
            roles = (legacyMembers.data || []).map((member) => ({
              ...member,
              revoked_at: null,
            }));
        } else if (!members.error) {
          roles = members.data || [];
        }
      }
      const roleByTrip = new Map(roles.map((member) => [member.trip_id, member]));
      const now = new Date();
      return {
        trips: rows.map((trip) => ({
            id: trip.id,
            role: ownedTripIds.has(trip.id)
              ? ("owner" as const)
              : roleByTrip.get(trip.id)?.revoked_at
                ? ("viewer" as const)
                : roleByTrip.get(trip.id)?.role === "editor"
                  ? ("editor" as const)
                  : ("viewer" as const),
            name: trip.name,
            start_date: trip.start_date,
            end_date: trip.end_date,
            timezone: trip.timezone,
            travelers: trip.travelers,
            style: trip.style,
            shared: trip.owner_id !== userId,
            lifecycle: lifecycle(
              trip.start_date,
              trip.end_date,
              trip.timezone,
              now,
            ),
          })),
        unavailable: false,
      };
    } catch {
      return { trips: [], unavailable: true };
    }
  },
);
