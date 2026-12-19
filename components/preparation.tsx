import Link from "next/link";
import { access } from "../lib/access";
import type { Segment, Trip } from "../lib/domain";
import type { Task } from "../lib/essentials";
import { loadPersonalPrep } from "../lib/personal-prep-server";
import { prepToday, smartPrep, type PrepBooking } from "../lib/smart-prep";
import { PrepWorkspace } from "./prep-workspace";

export async function Preparation({
  trip,
  segments,
  tab,
  canEditTrip,
}: {
  trip: Trip;
  segments: Segment[];
  tab: "before" | "packing";
  canEditTrip: boolean;
}) {
  const { db, user } = await access();
  const [personal, bookings, tasks] = await Promise.all([
    loadPersonalPrep(db, trip.id, user.id),
    db.from("bookings").select("*").eq("trip_id", trip.id),
    db.from("prep_tasks").select("*").eq("trip_id", trip.id),
  ]);
  return (
    <PrepWorkspace
      key={`${trip.id}:${user.id}`}
      trip={trip}
      {...personal}
      tab={tab}
      today={prepToday(trip.timezone)}
      suggestions={
        bookings.error || tasks.error
          ? []
          : smartPrep(
              trip,
              segments,
              (bookings.data || []) as PrepBooking[],
              (tasks.data || []) as Task[],
            ).map((s) =>
              !canEditTrip && s.action === "Add transport"
                ? {
                    ...s,
                    href: `/trips/${trip.id}?view=itinerary`,
                    action: "Review transport",
                  }
                : s,
            )
      }
      loadError={
        bookings.error || tasks.error
          ? "Some saved trip details couldn’t be loaded. Reload to review suggestions."
          : undefined
      }
      legacy={
        <Link
          className="prep-action-link"
          href={`/trips/${trip.id}?view=${tab === "packing" ? "packing" : "prep"}&group=shared`}
        >
          Open{" "}
          {tab === "packing"
            ? "existing packing lists & templates"
            : "shared trip checklist"}{" "}
          →
        </Link>
      }
    />
  );
}
