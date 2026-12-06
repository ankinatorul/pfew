import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { AppShell } from "../../components/app-shell";
import { ShareTripPanel } from "../../components/share-trip-panel";
import { TripOverviewView } from "../../components/trip-overview-view";
import type { TripOverview } from "../../lib/trip-overview";
import { useLocation } from "./batch01-navigation";
import { batch01Trips } from "./batch01-trips";
declare const __B01_MODELS__: Record<string, TripOverview>;
function Page() {
  const route = useLocation(),
    [note, setNote] = useState(""),
    [dateEdit, setDateEdit] = useState<{
      start_date: string;
      end_date: string;
    } | null>(null);
  useEffect(() => {
    const update = (event: Event) => setDateEdit((event as CustomEvent).detail);
    window.addEventListener("fixture:date-edit", update);
    return () => window.removeEventListener("fixture:date-edit", update);
  }, []);
  const [pathname, query] = route.split("?");
  const params = new URLSearchParams(query),
    view = params.get("view") || "hub";
  const id = pathname.split("/")[2];
  const trips = params.has("empty")
    ? []
    : params.has("past-only")
      ? [batch01Trips[2]]
      : batch01Trips.map((trip) =>
          trip.id === "upcoming" && dateEdit ? { ...trip, ...dateEdit } : trip,
        );
  return (
    <AppShell
      trips={trips}
      profile={{
        name: "Fixture traveler",
        email: null,
        avatarUrl: null,
        initials: "FT",
      }}
      userId="batch01-fixture"
      unavailable={false}
      fallbackId={trips[0]?.id || null}
    >
      {__B01_MODELS__[id] && view === "hub" ? (
        <TripOverviewView
          model={__B01_MODELS__[id]}
          role={id === "past" ? "editor" : "owner"}
          shareAction={
            <ShareTripPanel
              overviewActions
              canEdit
              data={{
                tripId: id,
                tripName: __B01_MODELS__[id].name,
                userId: "batch01-fixture",
                owner: id !== "past",
                ready: true,
                linkReady: true,
                members: [],
                pending: [],
                peopleReady: true,
                people: [
                  {
                    userId: "owner",
                    membershipId: null,
                    role: "owner",
                    name: "Fixture owner",
                    email: null,
                    avatarUrl: null,
                    initials: "FO",
                  },
                  {
                    userId: "editor",
                    membershipId: "fixture-member",
                    role: "editor",
                    name: "Fixture editor",
                    email: null,
                    avatarUrl: null,
                    initials: "FE",
                  },
                ],
              }}
              invite={async () => ({ error: "Not used in shell tests" })}
              manage={async () => ({ error: "Not used in shell tests" })}
              onRefresh={() => {}}
            />
          }
        />
      ) : (
        <section>
          <h1>
            {pathname === "/trips/new"
              ? "Create a Trip"
              : view === "bookings"
                ? "Your bookings"
                : pathname === "/"
                  ? "Welcome to Pfew"
                  : "Your itinerary"}
          </h1>
          <label>
            Unsaved note
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </section>
      )}
    </AppShell>
  );
}
createRoot(document.getElementById("fixture-root")!).render(<Page />);
