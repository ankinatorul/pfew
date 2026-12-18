import { createRoot } from "react-dom/client";
import { AppShell } from "../../components/app-shell";
import { TripOverviewView } from "../../components/trip-overview-view";
import { PrepWorkspace } from "../../components/prep-workspace";
import { TripMapCard } from "../../components/trip-map";
import { ShareTripPanel } from "../../components/share-trip-panel";
import {
  applyPersonalPrep,
  emptyPersonalPrep,
  type PrepSnapshot,
  type PersonalPrepCommand,
} from "../../lib/personal-prep";
import { prepPreview, smartPrep } from "../../lib/smart-prep";
import { tripMapData } from "../../lib/trip-map";
import type { TripOverview } from "../../lib/trip-overview";
import {
  batch02Trip,
  batch02OtherTrip,
  batch02Segments,
  batch02Bookings,
  batch02Tasks,
} from "./batch02-data";
import Link, { useLocation } from "./batch01-navigation";
declare const __B02_MODELS__: Record<string, TripOverview>;
function Page() {
  const route = useLocation(),
    [path, query] = route.split("?"),
    params = new URLSearchParams(query);
  const trip = path.includes(batch02OtherTrip.id)
    ? batch02OtherTrip
    : batch02Trip;
  const segments = trip.id === batch02Trip.id ? batch02Segments : [];
  const bookings = trip.id === batch02Trip.id ? batch02Bookings : [];
  const tasks = trip.id === batch02Trip.id ? batch02Tasks : [];
  const view = params.get("view") || "hub";
  const key = `batch02-fixture:traveler:${trip.id}`;
  const snapshot = (): PrepSnapshot =>
    JSON.parse(localStorage.getItem(key) || "null") || {
      revision: -1,
      state: emptyPersonalPrep(),
    };
  async function mutate(revision: number, command: PersonalPrepCommand) {
    const saved = snapshot();
    if (revision !== saved.revision)
      return { error: "Personal prep changed. Reload before saving." };
    const next = {
      revision: saved.revision + 1,
      state: applyPersonalPrep(saved.state, command, trip),
    };
    localStorage.setItem(key, JSON.stringify(next));
    return { snapshot: next };
  }
  const rules = smartPrep(trip, segments, bookings, tasks);
  const preview = prepPreview(
    trip.id,
    rules,
    snapshot().state,
    tasks,
    "2027-04-25",
  );
  return (
    <AppShell
      trips={[batch02Trip, batch02OtherTrip]}
      profile={{
        name: "Fixture traveler",
        email: null,
        avatarUrl: null,
        initials: "FT",
      }}
      userId="batch02-fixture"
      unavailable={false}
      fallbackId={trip.id}
    >
      {view === "hub" ? (
        <TripOverviewView
          model={__B02_MODELS__[trip.id]}
          role="owner"
          LinkComponent={Link}
          upcomingData={{
            preview: preview.items,
            urgent: preview.urgent,
            next: __B02_MODELS__[trip.id].nextBookings,
            today: "2027-04-25",
            prepAvailable: true,
            bookingsAvailable: true,
          }}
          mapCard={
            <TripMapCard
              key={trip.id}
              data={tripMapData(trip, segments, bookings, [])}
              collapsible
            />
          }
          shareAction={
            <ShareTripPanel
              overviewActions
              canEdit
              data={{
                tripId: trip.id,
                tripName: trip.name,
                userId: "fixture-owner",
                owner: true,
                ready: true,
                linkReady: true,
                members: [],
                pending: [],
                peopleReady: true,
                people: [
                  {
                    userId: "fixture-owner",
                    membershipId: null,
                    role: "owner",
                    name: "Fixture traveler",
                    email: null,
                    avatarUrl: null,
                    initials: "FT",
                  },
                ],
              }}
              invite={async () => ({})}
              manage={async () => ({})}
              onRefresh={() => {}}
            />
          }
        />
      ) : view === "prep" || view === "packing" ? (
        <PrepWorkspace
          key={`${trip.id}:${view}`}
          trip={trip}
          snapshot={snapshot()}
          ready
          suggestions={rules}
          today="2027-04-25"
          tab={view === "packing" ? "packing" : "before"}
          mutate={mutate}
          legacy={
            <Link href={`/trips/${trip.id}?view=bookings`}>
              Open existing shared records
            </Link>
          }
        />
      ) : (
        <section>
          <h1>Saved trip records</h1>
          <Link href={`/trips/${trip.id}?view=hub`}>Back to Overview</Link>
        </section>
      )}
    </AppShell>
  );
}
createRoot(document.getElementById("fixture-root")!).render(<Page />);
