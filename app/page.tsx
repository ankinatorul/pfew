import { HomeView } from "../components/home-view";
import Link from "next/link";
import { access } from "../lib/access";
import { accountProfile } from "../lib/account-profile";
import { defaultActiveTrip } from "../lib/app-navigation";
import { shellTrips } from "../lib/shell-data";
import "./home.css";
import { PageSkeleton } from "../components/page-skeleton";
export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string }>;
}) {
  const { user } = await access();
  const query = await searchParams;
  const { trips, unavailable } = await shellTrips(user.id);
  if (unavailable)
    throw new Error("Trips could not be loaded. Check database configuration.");
  const selected =
    trips.find((trip) => trip.id === query.trip) ||
    defaultActiveTrip(trips) ||
    trips.at(-1);
  // AppShell resolves the account's saved selection and replaces / with Overview.
  // Keep a useful server fallback without rendering the retired Home dashboard.
  if (selected)
    return (
      <>
        <PageSkeleton label="Opening your trip" />
        <Link className="sr-only" href={`/trips/${selected.id}?view=hub`}>
          Open Overview
        </Link>
      </>
    );
  return (
    <HomeView
      firstName={accountProfile(user).name.split(/\s+/)[0]}
      LinkComponent={Link}
    />
  );
}
