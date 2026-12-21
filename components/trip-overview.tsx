import Link from "next/link";
import type { ReactNode } from "react";
import { access } from "../lib/access";
import type { Segment, Trip } from "../lib/domain";
import type { Booking, Task } from "../lib/essentials";
import type { ItineraryIdea } from "../lib/itinerary";
import { duringTripPlan } from "../lib/during-trip";
import { loadPersonalPrep } from "../lib/personal-prep-server";
import { prepPreview, smartPrep } from "../lib/smart-prep";
import { loadTripMapData } from "../lib/trip-map-data";
import {
  tripOverview,
  tripOverviewPhase,
  type TripOverviewData,
} from "../lib/trip-overview";
import type { TripRole } from "../lib/trip-role";
import { ActiveOverviewClient } from "./active-overview-client";
import { Toggle } from "./essentials/forms";
import { PrepWorkspace } from "./prep-workspace";
import { TripMapCard } from "./trip-map";
import { FindingDismiss } from "./trip-overview-controls";
import { TripOverviewView } from "./trip-overview-view";
import { loadTripPeople, TripCrew } from "./trip-crew";
import { TripCostCard } from "./trip-cost";
import { tripCost } from "../lib/trip-cost";

export async function TripDashboard({
  trip,
  segments,
  role,
  day,
  now = new Date(),
}: {
  trip: Trip;
  segments: Segment[];
  role: TripRole;
  day?: string;
  now?: Date;
}) {
  const { db, user } = await access();
  // Started first so it loads alongside the phase's own queries.
  const people = loadTripPeople(db, trip).catch(() => null);
  const crew = async () => (
    <TripCrew
      tripId={trip.id}
      people={await people}
      userId={user.id}
      role={role}
    />
  );
  const costCard = (
    bookings: Booking[] | null,
    expenses: Parameters<typeof tripCost>[3] | null,
  ) =>
    bookings ? (
      <TripCostCard
        cost={tripCost(trip.currency, trip.budget, bookings, expenses || [])}
        tripId={trip.id}
        LinkComponent={Link}
      />
    ) : null;
  const expenseRows = () =>
    db
      .from("expenses")
      .select("amount,currency,booking_id")
      .eq("trip_id", trip.id);
  if (tripOverviewPhase(trip, now) === "traveling") {
    const [bookings, tasks, personal, ideas, expenses] = await Promise.all([
      db.from("bookings").select("*").eq("trip_id", trip.id),
      db.from("prep_tasks").select("*").eq("trip_id", trip.id),
      loadPersonalPrep(db, trip.id, user.id),
      db
        .from("ai_suggestions")
        .select(
          "id,title,note,category,source,dismissed,accepted_segment_id,context",
        )
        .eq("trip_id", trip.id),
      expenseRows(),
    ]);
    const records = bookings.error
      ? null
      : ((bookings.data || []) as Booking[]);
    const mapData = await loadTripMapData(db, trip, segments, records);
    return (
      <ActiveOverviewClient
        trip={trip}
        segments={segments}
        bookings={records}
        tasks={tasks.error ? [] : ((tasks.data || []) as Task[])}
        personalReminders={
          personal.ready ? personal.snapshot.state.reminders : []
        }
        savedIdeas={ideas.error ? [] : ((ideas.data || []) as ItineraryIdea[])}
        ideasAvailable={!ideas.error}
        now={now.toISOString()}
        plan={duringTripPlan(trip, segments, records, now)}
        role={role}
        mapCard={<TripMapCard data={mapData} collapsible />}
        shareAction={await crew()}
        costCard={costCard(records, expenses.error ? null : expenses.data)}
      />
    );
  }
  if (tripOverviewPhase(trip, now) === "upcoming") {
    const [bookings, tasks, personal, expenses] = await Promise.all([
      db.from("bookings").select("*").eq("trip_id", trip.id),
      db.from("prep_tasks").select("*").eq("trip_id", trip.id),
      loadPersonalPrep(db, trip.id, user.id),
      expenseRows(),
    ]);
    const data: TripOverviewData = {
      bookings: bookings.error ? null : bookings.data || [],
      tasks: tasks.error ? null : tasks.data || [],
      packingLists: null,
      packingItems: null,
      documents: null,
      allocations: null,
      expenses: null,
      includePrepaid: null,
      findings: null,
      decisions: null,
    };
    const model = tripOverview(trip, segments, data, now, day);
    const mapData = await loadTripMapData(db, trip, segments, data.bookings);
    const preview =
      data.bookings && data.tasks && personal.ready
        ? prepPreview(
            trip.id,
            smartPrep(trip, segments, data.bookings, data.tasks),
            personal.snapshot.state,
            data.tasks,
            model.today,
          )
        : { items: [], urgent: [] };
    return (
      <TripOverviewView
        model={model}
        role={role}
        LinkComponent={Link}
        mapCard={<TripMapCard key={trip.id} data={mapData} collapsible />}
        shareAction={await crew()}
        costCard={costCard(
          data.bookings,
          expenses.error ? null : expenses.data,
        )}
        upcomingData={{
          prepPreview: (
            <PrepWorkspace
              trip={trip}
              {...personal}
              tab="before"
              preview
              today={model.today}
              suggestions={
                data.bookings && data.tasks
                  ? smartPrep(trip, segments, data.bookings, data.tasks)
                  : []
              }
            />
          ),
          preview: preview.items.map((item) =>
            role === "viewer" && item.href.includes("?view=add")
              ? { ...item, href: `/trips/${trip.id}?view=itinerary` }
              : item,
          ),
          urgent: preview.urgent,
          next: model.nextBookings,
          today: model.today,
          prepAvailable:
            personal.ready && data.tasks !== null && data.bookings !== null,
          bookingsAvailable: data.bookings !== null,
        }}
      />
    );
  }
  const results = await Promise.all([
    db.from("bookings").select("*").eq("trip_id", trip.id),
    db.from("prep_tasks").select("*").eq("trip_id", trip.id),
    db.from("packing_lists").select("id").eq("trip_id", trip.id),
    db.from("packing_items").select("packed").eq("trip_id", trip.id),
    db
      .from("booking_attachments")
      .select("state")
      .eq("trip_id", trip.id)
      .eq("owner_id", user.id),
    db.from("budget_allocations").select("*").eq("trip_id", trip.id),
    db.from("expenses").select("*").eq("trip_id", trip.id),
    db.from("budget_settings").select("include_prepaid").eq("trip_id", trip.id),
    db
      .from("trip_check_findings")
      .select("id,fingerprint")
      .eq("trip_id", trip.id),
    db
      .from("finding_decisions")
      .select("finding_id,decision,remind_after")
      .eq("trip_id", trip.id),
  ]);
  function rows<T>(index: number) {
    return results[index].error ? null : ((results[index].data || []) as T);
  }
  const settings = rows<{ include_prepaid: boolean }[]>(7);
  const data: TripOverviewData = {
    bookings: rows(0),
    tasks: rows(1),
    packingLists: rows(2),
    packingItems: rows(3),
    documents: rows(4),
    allocations: rows(5),
    expenses: rows(6),
    includePrepaid: settings ? (settings[0]?.include_prepaid ?? true) : null,
    findings: rows(8),
    decisions: rows(9),
  };
  const mapData = await loadTripMapData(db, trip, segments, data.bookings);
  const model = tripOverview(trip, segments, data, now, day);
  const taskActions: Record<string, ReactNode> = {};
  const findingActions: Record<string, ReactNode> = {};
  if (role !== "viewer" && model.phase === "upcoming") {
    for (const task of model.tasks?.open.slice(0, 3) || [])
      taskActions[task.id] = (
        <Toggle
          table="prep_tasks"
          trip={trip.id}
          id={task.id}
          value={task.done}
        />
      );
    for (const suggestion of model.suggestions)
      if (suggestion.findingId)
        findingActions[suggestion.key] = (
          <FindingDismiss
            tripId={trip.id}
            findingId={suggestion.findingId}
            title={suggestion.title}
          />
        );
  }
  return (
    <TripOverviewView
      model={model}
      mapCard={<TripMapCard data={mapData} collapsible />}
      role={role}
      LinkComponent={Link}
      taskActions={taskActions}
      findingActions={findingActions}
      shareAction={await crew()}
      costCard={costCard(data.bookings, data.expenses)}
    />
  );
}
