import Link from "next/link";
import { access } from "../../lib/access";

export default async function Help() {
  await access();
  return (
    <section className="card">
      <span className="eyebrow">A little guidance</span>
      <h1>Help &amp; Support</h1>
      <p>
        Choose your trip, then use Overview, Itinerary, Bookings and Prep or
        Map.
      </p>
      <p>
        More opens Map or Prep, sharing, trip editing, My Trips, trip creation
        and Account. Packing and reminders are in Prep; costs and uploaded
        booking files stay with their bookings.
      </p>
      <div className="actions">
        <Link className="button secondary" href="/profile/checks">
          Check app setup
        </Link>
        <Link className="button secondary" href="/profile">
          Your account
        </Link>
        <Link className="button secondary" href="/trips">
          Find a trip
        </Link>
      </div>
    </section>
  );
}
