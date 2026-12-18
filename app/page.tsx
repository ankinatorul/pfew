import { HomeView } from "../components/home-view";
import Link from "next/link";
import { finalizedTrips } from "../lib/finalized-trips";
import { access } from "../lib/access";
import { accountProfile } from "../lib/account-profile";
import { nextTrip, type Trip } from "../lib/domain";
export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string }>;
}) {
  const { db, user } = await access();
  const query = await searchParams;
  const { data, error } = await finalizedTrips(db);
  if (error)
    throw new Error("Trips could not be loaded. Check database configuration.");
  const trips = (data || []) as Trip[];
  const selected =
    trips.find((trip) => trip.id === query.trip) ||
    nextTrip(trips, new Date()) ||
    trips.at(-1);
  // AppShell resolves the account's saved selection and replaces / with Overview.
  // Keep a useful server fallback without rendering the retired Home dashboard.
  if (selected)
    return (
      <p role="status">
        Opening your trip…{" "}
        <Link href={`/trips/${selected.id}?view=hub`}>Open Overview</Link>
      </p>
    );
  return (
    <HomeView
      firstName={accountProfile(user).name.split(/\s+/)[0]}
      LinkComponent={Link}
    />
  );
}
