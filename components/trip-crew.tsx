import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TripPerson } from "../lib/collaboration";
import type { Trip } from "../lib/domain";
import { schemaCapability } from "../lib/schema-capability";
import { parseTripPeople } from "../lib/trip-people";
import type { TripRole } from "../lib/trip-role";
import { AccountAvatar } from "./account-avatar";

// Everyone with access to the trip, for the Overview. One RPC; RLS decides
// what each member may see. Null when collaboration is unavailable.
export async function loadTripPeople(
  db: SupabaseClient,
  trip: Trip,
): Promise<TripPerson[] | null> {
  const capability = await schemaCapability(db, "collaboration_version");
  if (capability.error || capability.data !== 1) return null;
  const { data, error } = await db.rpc("trip_people", { target: trip.id });
  return error ? null : parseTripPeople(data);
}

// Keeps the Overview card short; the Share panel lists everyone.
const shown = 4;
const roleLabel = { owner: "Owner", editor: "Can edit", viewer: "Can view" };

export function TripCrew({
  tripId,
  people,
  userId,
  role,
}: {
  tripId: string;
  people: TripPerson[] | null;
  userId: string;
  role: TripRole;
}) {
  if (!people?.length) return null;
  const solo = people.length === 1;
  // Only the owner can invite or change who is on the trip.
  if (solo && role !== "owner") return null;
  const sorted = [...people].sort(
    (a, b) =>
      Number(b.userId === userId) - Number(a.userId === userId) ||
      Number(b.role === "owner") - Number(a.role === "owner") ||
      a.name.localeCompare(b.name),
  );
  return (
    <section className="trip-crew" aria-labelledby="trip-crew-title">
      <div className="trip-crew-head">
        <h3 id="trip-crew-title">Travelling together</h3>
        {role === "owner" && (
          <Link className="link" href={`/trips/${tripId}?view=hub&panel=share`}>
            {solo ? "Invite" : "Manage"}
          </Link>
        )}
      </div>
      {solo ? (
        <p className="muted">Just you so far.</p>
      ) : (
        <ul className="trip-crew-list">
          {sorted.slice(0, shown).map((person) => (
            <li key={person.userId}>
              <AccountAvatar key={person.avatarUrl} profile={person} />
              <span>
                <strong>
                  {person.userId === userId ? "You" : person.name}
                </strong>
                <small>{roleLabel[person.role]}</small>
              </span>
            </li>
          ))}
          {sorted.length > shown && (
            <li className="trip-crew-more">
              <small>+{sorted.length - shown} more</small>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
