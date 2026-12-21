import { schemaCapability } from "../../../lib/schema-capability";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense, cloneElement, isValidElement, type ReactNode } from "react";
import { BookingBudget } from "../../../components/booking-budget";
import { Destinations } from "../../../components/destinations";
import { EssentialsView } from "../../../components/essentials/view";
import { SegmentForm } from "../../../components/forms";
import { Itinerary } from "../../../components/itinerary";
import { MoreView } from "../../../components/more-view";
import { PackingDocuments } from "../../../components/packing-documents";
import { Preparation } from "../../../components/preparation";
import { RouteDialog } from "../../../components/route-dialog";
import { ShareTrip } from "../../../components/share-trip";
import { TripEdit } from "../../../components/trip-edit";
import { TripExplorer } from "../../../components/trip-map";
import { TripDashboard } from "../../../components/trip-overview";
import { access } from "../../../lib/access";
import { destinationOrder } from "../../../lib/destination-management";
import { days, type Segment, type Trip } from "../../../lib/domain";
import { displayTrip } from "../../../lib/finalized-trips";
import { loadTripMapData } from "../../../lib/trip-map-data";
import { retiredTripRedirect } from "../../../lib/trip-navigation";
import { tripRole } from "../../../lib/trip-role";
import { PageSkeleton } from "../../../components/page-skeleton";
export default async function Hub({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    view?: string;
    day?: string;
    edit?: string;
    kind?: string;
    group?: string;
    search?: string;
    panel?: string;
    destination?: string;
    plan?: string;
    explore?: string;
    category?: string;
  }>;
}) {
  const { id } = await params,
    q = await searchParams,
    { db, user } = await access();
  const { data, error } = await db
    .from("trips")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) notFound();
  if (data.creation_state === "draft") {
    if (data.owner_id !== user.id) notFound();
    redirect("/trips/new?draft=" + id);
  }
  const trip = displayTrip(data as Trip);
  const [role, { data: items, error: itemError }] = await Promise.all([
    tripRole(db, trip, user.id),
    db
      .from("trip_segments")
      .select("*")
      .eq("trip_id", id)
      .order("local_time")
      .order("position"),
  ]);
  const canEdit = role !== "viewer";
  if (itemError) throw new Error("Trip details could not be loaded");
  const segments = (items || []) as Segment[];
  const selected = segments.find((s) => s.id === (q.edit || q.plan));
  const old = retiredTripRedirect(id, {
    ...q,
    ...(q.view === "add" && selected?.kind === "destination"
      ? { kind: "destination" }
      : {}),
  });
  if (old)
    redirect(
      !canEdit && (q.view === "destinations" || q.view === "settings")
        ? `/trips/${id}?view=map`
        : old,
    );
  const view = q.view || "hub";
  if (
    ![
      "hub",
      "itinerary",
      "bookings",
      "prep",
      "packing",
      "map",
      "more",
    ].includes(view)
  )
    redirect(`/trips/${id}?view=hub`);
  const day = days(trip.start_date, trip.end_date).includes(q.day || "")
    ? q.day!
    : trip.start_date;
  const now = new Date();
  let screen: ReactNode;
  if (view === "hub")
    screen = (
      <TripDashboard
        trip={trip}
        segments={segments}
        role={role}
        day={q.day}
        now={now}
      />
    );
  else if (view === "more")
    screen = (
      <MoreView
        trip={{
          ...trip,
          shared: trip.owner_id !== user.id,
          role,
          lifecycle: "upcoming",
        }}
        now={now}
      />
    );
  else if (view === "map") {
    const [mapData, capability, management] = await Promise.all([
      loadTripMapData(db, trip, segments),
      schemaCapability(db, "destination_order_version"),
      schemaCapability(db, "destination_management_version"),
    ]);
    const order =
      !capability.error && capability.data === 1
        ? destinationOrder(
            trip,
            segments,
            !management.error && management.data === 1,
          )
        : undefined;
    screen = <TripExplorer data={mapData} canEdit={canEdit} order={order} />;
  } else if (view === "itinerary")
    screen = (
      <Suspense
        // Keyed by trip only: changing day keeps the current day on screen
        // (dimmed) until the next one is ready, instead of a placeholder.
        key={id + ":itinerary"}
        fallback={<PageSkeleton label="Loading itinerary" />}
      >
        <Itinerary
          trip={trip}
          segments={segments}
          canEdit={canEdit}
          day={q.day}
          explore={q.explore === "1"}
        />
        {q.plan && canEdit && (
          <section aria-label="Saved plan editor">
            <h2>{selected ? "Edit saved plan" : "Add a plan"}</h2>
            <SegmentForm
              key={selected?.id || "new"}
              trip={trip}
              item={selected}
              kind={q.kind}
              destinations={segments.filter((s) => s.kind === "destination")}
            />
          </section>
        )}
      </Suspense>
    );
  else if (view === "bookings")
    screen = (
      <Suspense
        key={id + ":bookings"}
        fallback={<PageSkeleton label="Loading bookings" />}
      >
        <BookingBudget
          trip={trip}
          segments={segments}
          view="bookings"
          canEdit={canEdit}
          edit={q.edit}
          initialCategory={
            q.category === "accommodation" ? "accommodation" : undefined
          }
        />
      </Suspense>
    );
  else if (q.group === "shared")
    screen =
      view === "packing" ? (
        <PackingDocuments
          trip={trip}
          segments={segments}
          view="packing"
          canEdit={canEdit}
          edit={q.edit}
        />
      ) : (
        <EssentialsView trip={trip} segments={segments} edit={q.edit} />
      );
  else {
    if (q.edit)
      redirect(
        `/trips/${id}?${new URLSearchParams({ view, group: "shared", edit: q.edit, ...(q.day ? { day: q.day } : {}) })}`,
      );
    screen = (
      <Preparation
        trip={trip}
        segments={segments}
        tab={view === "packing" ? "packing" : "before"}
        canEditTrip={canEdit}
      />
    );
  }
  let panel: ReactNode = null;
  if (q.panel === "share")
    panel = (
      <ShareTrip key={id + ":share"} trip={trip} role={role} defaultOpen />
    );
  if (q.panel === "edit") {
    if (!canEdit) notFound();
    if (role !== "owner") {
      const capability = await schemaCapability(db, "collaboration_version");
      if (capability.error || capability.data !== 1) notFound();
    }
    const [editing, ordering] = await Promise.all([
      schemaCapability(db, "destination_management_version"),
      schemaCapability(db, "destination_order_version"),
    ]);
    panel = (
      <RouteDialog title="Edit trip">
        <TripEdit
          trip={trip}
          day={day}
          canDelete={role === "owner"}
          LinkComponent={Link}
          embedded
          destinationsEditor={
            <Destinations
              trip={trip}
              segments={segments}
              canEdit={canEdit}
              ready={!editing.error && editing.data === 1}
              orderReady={!ordering.error && ordering.data === 1}
              mixedReady={!editing.error && editing.data === 1}
              initialEdit={q.destination}
              embedded
            />
          }
        />
      </RouteDialog>
    );
  }
  // Keyed by view so switching sections remounts the screen and replays
  // the short fade-in (#content > * in globals.css); same-view updates
  // never re-animate. No wrapper element, so the DOM stays unchanged.
  const content = isValidElement(screen)
    ? cloneElement(screen, { key: id + ":" + view })
    : screen;
  return panel ? (
    <>
      {content}
      {panel}
    </>
  ) : (
    content
  );
}
