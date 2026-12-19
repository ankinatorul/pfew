import Link from "next/link";
import { appNavigation } from "../lib/app-navigation";
import type { TripCard } from "../lib/trip-collection";
export function MoreView({ trip, now }: { trip: TripCard; now?: Date }) {
  const items = appNavigation(
    trip,
    `/trips/${trip.id}`,
    "more",
    null,
    now,
  ).more;
  return (
    <div className="more-page">
      <h1>More</h1>
      <section className="more-list" aria-label="More trip sections">
        {items.map((item) =>
          item.href ? (
            <Link key={item.key} href={item.href}>
              {item.label}
              <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <span key={item.key} aria-disabled="true">
              {item.label}
              <span aria-hidden="true">→</span>
            </span>
          ),
        )}
      </section>
    </div>
  );
}
