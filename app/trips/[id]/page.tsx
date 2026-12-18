import { Destinations } from "../../../components/destinations";
import { Preparation } from "../../../components/preparation";
import { destinationOrder } from "../../../lib/destination-management";
import { TripExplorer } from "../../../components/trip-map";
import { loadTripMapData } from "../../../lib/trip-map-data";
import { PackingDocuments } from "../../../components/packing-documents";
import { BookingBudget } from "../../../components/booking-budget";
import { Suspense } from "react";
import { Itinerary } from "../../../components/itinerary";
import { TripDashboard } from "../../../components/trip-overview";
import { TripEdit } from "../../../components/trip-edit";
import { QuickAdd } from "../../../components/quick-add";
import { DayPlanControls } from "../../../components/day-plan-controls";
import { TravelNotes } from "../../../components/travel-notes";
import { ResearchView } from "../../../components/research-view";
import { OfflineView } from "../../../components/offline-view";
import { CollaborationView } from "../../../components/collaboration-view";
import { displayTrip } from "../../../lib/finalized-trips";
import { tripRole } from "../../../lib/trip-role";
import { Intelligence } from "../../../components/intelligence";
import { EssentialsView } from "../../../components/essentials/view";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { access } from "../../../lib/access";
import { days, type Trip, type Segment } from "../../../lib/domain";
import { SegmentForm, Delete } from "../../../components/forms";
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
  }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { db, user } = await access();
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
  const role = await tripRole(db, trip, user.id);
  const canEdit = role !== "viewer";
  const view = q.view || "hub";
  if (
    view === "import" ||
    view === "customize" ||
    view === "reminders" ||
    (view === "prep" && q.group === "reminders")
  ) {
    const query = new URLSearchParams({
      view:
        view === "import" ? "bookings" : view === "customize" ? "hub" : "prep",
    });
    if (q.day) query.set("day", q.day);
    if (q.edit) query.set("edit", q.edit);
    if (view === "reminders" || q.group === "reminders")
      query.set("group", "shared");
    redirect(`/trips/${id}?${query}`);
  }
  if (
    ![
      "hub",
      "destinations",
      "stays",
      "map",
      "itinerary",
      "ideas",
      "bookings",
      "budget",
      "prep",
      "packing",
      "documents",
      "settings",
      "places",
      "check",
      "research",
      "offline",
      "people",
      "add",
      "transport",
    ].includes(view)
  )
    redirect(`/trips/${id}?view=hub`);
  const { data: items, error: itemError } = await db
    .from("trip_segments")
    .select("*")
    .eq("trip_id", id)
    .order("local_time")
    .order("position");
  if (itemError) throw new Error("Trip details could not be loaded");
  const segments = (items || []) as Segment[];
  const overviewNow = new Date();
  if (view === "hub")
    return (
      <TripDashboard
        trip={trip}
        segments={segments}
        role={role}
        day={q.day}
        now={overviewNow}
      />
    );
  if (view === "destinations") {
    const [editing, ordering] = await Promise.all([
      db.rpc("destination_management_version"),
      db.rpc("destination_order_version"),
    ]);
    return (
      <Destinations
        trip={trip}
        segments={segments}
        canEdit={canEdit}
        ready={!editing.error && editing.data === 1}
        orderReady={!ordering.error && ordering.data === 1}
        mixedReady={!editing.error && editing.data === 1}
        initialEdit={q.edit}
      />
    );
  }
  if (
    view === "add" &&
    (q.kind === "destination" ||
      segments.some(
        (s) =>
          s.id === q.edit && s.kind === "destination" && s.status !== "idea",
      ))
  )
    redirect(`/trips/${id}?view=destinations&edit=${q.edit || "new"}`);
  if (view === "stays")
    return (
      <>
        <BookingBudget
          trip={trip}
          segments={segments}
          view="bookings"
          canEdit={canEdit}
          edit={q.edit}
          initialCategory="accommodation"
        />
        {segments.some((s) => s.kind === "stay") && (
          <section className="card">
            <h2>Saved stay plans</h2>
            {segments
              .filter((s) => s.kind === "stay")
              .map((s) => (
                <p key={s.id}>
                  <Link href={`/trips/${id}?view=add&edit=${s.id}`}>
                    {s.title}
                  </Link>{" "}
                  · {s.start_date} – {s.end_date}
                </p>
              ))}
          </section>
        )}
      </>
    );
  if (view === "map") {
    const [mapData, capability, management] = await Promise.all([
      loadTripMapData(db, trip, segments),
      db.rpc("destination_order_version"),
      db.rpc("destination_management_version"),
    ]);
    const order =
      !capability.error && capability.data === 1
        ? destinationOrder(
            trip,
            segments,
            !management.error && management.data === 1,
          )
        : undefined;
    return <TripExplorer data={mapData} canEdit={canEdit} order={order} />;
  }
  if (view === "itinerary" || view === "ideas")
    return (
      <Suspense
        key={id + ":" + (q.day || "")}
        fallback={
          <div className="trip-itinerary" aria-busy="true">
            <h1>Your itinerary</h1>
            <p role="status">Loading your saved plans…</p>
          </div>
        }
      >
        <Itinerary
          trip={trip}
          segments={segments}
          canEdit={canEdit}
          day={q.day}
          explore={view === "ideas"}
        />
      </Suspense>
    );
  if (view === "bookings" || view === "budget")
    return (
      <Suspense
        key={id + ":" + view}
        fallback={
          <div
            className={
              view === "bookings"
                ? "trip-bookings money-page"
                : "trip-budget money-page"
            }
            aria-busy="true"
          >
            <h1>{view === "bookings" ? "Your bookings" : "Your budget"}</h1>
            <p role="status">Loading your saved details…</p>
          </div>
        }
      >
        <BookingBudget
          trip={trip}
          segments={segments}
          view={view}
          canEdit={canEdit}
          edit={q.edit}
        />
      </Suspense>
    );
  if ((view === "prep" || view === "packing") && q.edit && q.group !== "shared")
    redirect(
      `/trips/${id}?${new URLSearchParams({ view, group: "shared", edit: q.edit, ...(q.day ? { day: q.day } : {}) })}`,
    );
  if ((view === "prep" || view === "packing") && q.group !== "shared")
    return (
      <Preparation
        trip={trip}
        segments={segments}
        tab={view === "packing" ? "packing" : "before"}
        canEditTrip={canEdit}
      />
    );
  if (view === "packing" || view === "documents")
    return (
      <Suspense
        key={id + ":" + view}
        fallback={
          <div
            className={
              view === "packing"
                ? "trip-packing money-page"
                : "trip-documents money-page"
            }
            aria-busy="true"
          >
            <h1>{view === "packing" ? "Prep" : "Your documents"}</h1>
            <p role="status">Loading your saved items…</p>
          </div>
        }
      >
        <PackingDocuments
          trip={trip}
          segments={segments}
          view={view}
          canEdit={canEdit}
          edit={q.edit}
        />
      </Suspense>
    );
  const day = days(trip.start_date, trip.end_date).includes(q.day || "")
    ? q.day!
    : trip.start_date;
  if (view === "settings") {
    if (!canEdit) notFound();
    if (role !== "owner") {
      const capability = await db.rpc("collaboration_version");
      if (capability.error || capability.data !== 1) notFound();
    }
    return (
      <TripEdit
        trip={trip}
        day={day}
        canDelete={role === "owner"}
        LinkComponent={Link}
      />
    );
  }
  const base = "/trips/" + id;
  const selected = segments.find((s) => s.id === q.edit);
  return (
    <div className={role === "viewer" ? "trip-viewer" : undefined}>
      {role === "viewer" && (
        <p className="card" role="status">
          You have view-only access to this shared trip.
        </p>
      )}
      {view === "prep" && (
        <EssentialsView trip={trip} segments={segments} edit={q.edit} />
      )}
      {["places", "check"].includes(view) && (
        <Intelligence
          trip={trip}
          segments={segments}
          view={view === "places" ? "places" : "check"}
          canEdit={canEdit}
          searchQuery={
            typeof q.search === "string" ? q.search.slice(0, 200) : undefined
          }
        />
      )}
      {view === "research" && (
        <ResearchView trip={trip} segments={segments} canEdit={canEdit} />
      )}
      {view === "offline" && <OfflineView tripId={id} />}
      {view === "people" && <CollaborationView trip={trip} role={role} />}
      {view === "add" && canEdit && (
        <>
          <h1>{selected ? "Edit your plan" : "Add a plan"}</h1>
          <p className="muted">
            Add a plan manually, or find a place in Map and save it to Ideas.
          </p>
          {!selected && (
            <div className="actions">
              <Link
                className="button secondary"
                href={base + "?view=bookings&edit=new"}
              >
                Add booking
              </Link>
              <Link className="button secondary" href={base + "?view=map"}>
                Find and save a place
              </Link>
            </div>
          )}
          {!selected && (
            <QuickAdd
              trip={trip}
              destinations={segments.filter(
                (item) => item.kind === "destination",
              )}
              day={day}
              livePlaces={Boolean(process.env.GOOGLE_PLACES_API_KEY)}
            />
          )}
          {!selected && <h2>Or add the full details.</h2>}
          <SegmentForm
            key={selected?.id || q.kind || "new"}
            trip={trip}
            item={selected}
            kind={q.kind}
            destinations={segments.filter((s) => s.kind === "destination")}
          />
        </>
      )}
      {view === "transport" && (
        <>
          <div className="row">
            <h1>Transport</h1>
            <Link
              data-edit-action
              className="button secondary"
              href={base + "?view=add&day=" + day + "&kind=transport"}
            >
              Add journey
            </Link>
          </div>
          <div className="timeline">
            {segments
              .filter((s) => s.kind === "transport")
              .map((s) => (
                <article className="card" key={s.id}>
                  <div className="row">
                    <span className="eyebrow">
                      {s.kind} · {s.local_time || "Flexible"}{" "}
                      {s.local_time && s.timezone}
                    </span>
                    <span className="pill">{s.status}</span>
                  </div>
                  <h3>{s.title}</h3>
                  <small>
                    {s.start_date}
                    {s.end_date !== s.start_date ? " → " + s.end_date : ""}
                  </small>
                  {s.address && <p>{s.address}</p>}
                  {s.provider && <p>Provider: {s.provider}</p>}
                  {s.reference && <p>Reference: {s.reference}</p>}
                  {s.kind === "transport" && (
                    <p>
                      {s.transport_mode} ·{" "}
                      {s.origin || "Departure not specified"} →{" "}
                      {s.arrival_location || "Arrival not specified"}
                      {s.arrival_time &&
                        ` · arrival ${s.end_date} ${s.arrival_time} ${s.arrival_timezone || "(zone unspecified)"}`}
                    </p>
                  )}
                  {s.notes && <TravelNotes text={s.notes} />}
                  {s.duration_minutes && (
                    <p className="muted">
                      Saved duration: {s.duration_minutes} minutes
                    </p>
                  )}
                  {canEdit && (
                    <DayPlanControls
                      key={s.id + String(s.updated_at)}
                      item={s}
                      trip={trip}
                    />
                  )}
                  <div className="actions">
                    <Link
                      data-edit-action
                      className="button secondary"
                      href={base + "?view=add&edit=" + s.id}
                    >
                      Edit / move
                    </Link>
                    <Delete
                      id={s.id}
                      tripId={id}
                      revision={s.itinerary_revision ?? 0}
                    />
                  </div>
                </article>
              ))}
          </div>
          {!segments.some((s) => s.kind === "transport") && (
            <div className="empty">
              <h3>Nothing here just yet.</h3>
              <p>Keep it open, or add a plan you already have.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
