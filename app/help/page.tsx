import Link from "next/link";
import { access } from "../../lib/access";

export default async function Help() {
  await access();
  return (
    <section className="card">
      <span className="eyebrow">A little guidance</span>
      <h1>Help &amp; Support</h1>
      <p>
        Choose a trip with the trip selector to open its Overview, Itinerary,
        Bookings and Prep or Map. Packing is inside Prep.
      </p>
      <p>
        More opens Documents, Budget and the other trip tools, including Prep or
        Map. On mobile, open your account menu for My Trips, Create a Trip,
        Settings and Help &amp; Support.
      </p>
      <p>
        Documents belong to their uploader. Attach new files from a booking, or
        manage your uploads from Your account.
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
