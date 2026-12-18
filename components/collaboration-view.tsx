import type { Trip } from "../lib/domain";
import type { TripRole } from "../lib/trip-role";
import { ShareTrip } from "./share-trip";
export function CollaborationView({
  trip,
  role,
}: {
  trip: Trip;
  role: TripRole;
}) {
  return (
    <section>
      <h1>People</h1>
      <ShareTrip trip={trip} role={role} defaultOpen />
    </section>
  );
}
