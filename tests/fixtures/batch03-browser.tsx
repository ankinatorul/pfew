import { createRoot } from "react-dom/client";
import { useState } from "react";
import { AppShell } from "../../components/app-shell";
import { ActiveOverview } from "../../components/active-overview";
import { TripMapCard } from "../../components/trip-map";
import { ShareTripPanel } from "../../components/share-trip-panel";
import { tripMapData } from "../../lib/trip-map";
import { duringTripPlan } from "../../lib/during-trip";
import type { Segment } from "../../lib/domain";
import type { ItineraryCommand } from "../../lib/itinerary";
import { batch03Trip as trip, batch03Now, batch03State } from "./batch03-data";
import { overviewSegment } from "./trip-overview";
import Link, { useLocation } from "./batch01-navigation";
function Page() {
  const [, refresh] = useState(0);
  const route = useLocation(),
    params = new URLSearchParams(route.split("?")[1] || "");
  const mode = params.get("mode") || "planned",
    view = params.get("view") || "hub";
  const original = batch03State(mode);
  const key = `batch03-fixture:${trip.id}:${mode}`;
  const saved = () =>
    JSON.parse(localStorage.getItem(key) || "null") as {
      segments: Segment[];
      accepted: Record<string, string>;
    } | null;
  const local = saved();
  const segments = local?.segments || original.segments;
  const ideas = original.ideas.map((i) => ({
    ...i,
    accepted_segment_id: local?.accepted[i.id] || null,
  }));
  async function mutate(command: ItineraryCommand) {
    if (mode === "viewer") return { error: "Editing permission required" };
    if (command.op !== "add-idea") return { error: "Use the existing editor" };
    const state = saved() || { segments, accepted: {} };
    if (state.accepted[command.id]) return { id: state.accepted[command.id] };
    const idea = ideas.find((i) => i.id === command.id);
    if (!idea) return { error: "Suggestion unavailable" };
    const id = crypto.randomUUID();
    state.segments.push(
      overviewSegment({
        id,
        title: idea.title,
        notes: idea.note,
        kind: "activity",
        status: "planned",
        start_date: command.day,
        end_date: command.day,
        timezone: trip.timezone,
        local_time: "",
        destination_id: command.destination,
      }),
    );
    state.accepted[idea.id] = id;
    localStorage.setItem(key, JSON.stringify(state));
    return { id };
  }
  return (
    <AppShell
      trips={[trip]}
      profile={{
        name: "Fixture traveler",
        email: null,
        avatarUrl: null,
        initials: "FT",
      }}
      userId="batch03-fixture"
      unavailable={false}
      fallbackId={trip.id}
    >
      {view === "hub" ? (
        <ActiveOverview
          key={trip.id + mode}
          trip={trip}
          segments={segments}
          bookings={original.bookings}
          savedIdeas={ideas}
          ideasAvailable={mode !== "error"}
          tasks={[]}
          now={batch03Now}
          plan={duringTripPlan(
            trip,
            segments,
            original.bookings,
            new Date(batch03Now),
          )}
          role={mode === "viewer" ? "viewer" : "owner"}
          mutate={mutate}
          onRefresh={() => refresh((value) => value + 1)}
          LinkComponent={Link}
          mapCard={
            <TripMapCard
              data={tripMapData(trip, segments, original.bookings || [], [])}
              collapsible
            />
          }
          shareAction={
            <ShareTripPanel
              overviewActions
              canEdit={mode !== "viewer"}
              data={{
                tripId: trip.id,
                tripName: trip.name,
                userId: "fixture-owner",
                owner: mode !== "viewer",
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
      ) : (
        <section>
          <h1>
            {view === "itinerary" ? "Your itinerary" : "Saved trip records"}
          </h1>
          <Link href={`/trips/${trip.id}?view=hub&mode=${mode}`}>
            Back to Overview
          </Link>
        </section>
      )}
    </AppShell>
  );
}
createRoot(document.getElementById("fixture-root")!).render(<Page />);
