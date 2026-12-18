"use client";
import { useRef, useState, type ElementType, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Sparkles,
  BedDouble,
  ArrowUpRight,
} from "lucide-react";
import { lifecycle, type Trip, type Segment } from "../lib/domain";
import type { Booking, Task } from "../lib/essentials";
import { duringTripPlan, type DuringTripPlan } from "../lib/during-trip";
import type { TripRole } from "../lib/trip-role";
import type {
  ItineraryIdea,
  ItineraryCommand,
  ItineraryResult,
} from "../lib/itinerary";
import type { PersonalReminder } from "../lib/personal-prep";
import { useTripClock } from "../lib/use-trip-clock";
import { activeInspiration, type ActiveIdea } from "../lib/active-inspiration";
import { dueLabel } from "../lib/smart-prep";
import { DuringTripSections } from "./during-trip-plan";
import { useOnline } from "./essentials/online";

export type ActiveOverviewProps = {
  trip: Trip;
  segments: Segment[];
  bookings: Booking[] | null;
  tasks: Task[];
  personalReminders?: PersonalReminder[];
  savedIdeas?: ItineraryIdea[];
  ideasAvailable?: boolean;
  now: string;
  initialPlan?: DuringTripPlan;
  role: TripRole;
  shareAction?: ReactNode;
  mapCard?: ReactNode;
  LinkComponent?: ElementType;
  mutate?: (command: ItineraryCommand) => Promise<ItineraryResult>;
  onRefresh?: () => void;
};
function Inspiration({
  ideas,
  canEdit,
  available,
  day,
  destination,
  href,
  LinkComponent,
  onAdd,
}: {
  ideas: ActiveIdea[];
  canEdit: boolean;
  available: boolean;
  day: string;
  destination: string | null;
  href: string;
  LinkComponent: ElementType;
  onAdd: (idea: ActiveIdea) => Promise<boolean>;
}) {
  const [count, setCount] = useState(2),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const lock = useRef(false);
  const online = useOnline();
  async function add(idea: ActiveIdea) {
    if (lock.current || !online) return;
    lock.current = true;
    setBusy(idea.id);
    setError("");
    try {
      if (!(await onAdd(idea)))
        setError(
          "Couldn’t add this plan. Reconnect and reload before retrying.",
        );
    } catch {
      setError("Couldn’t add this plan. Your itinerary is unchanged.");
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  return (
    <section
      className="active-inspiration"
      aria-label="A little inspiration for today"
      aria-busy={!!busy}
    >
      <div className="active-section-heading">
        <h3>
          {ideas.length
            ? "A little inspiration"
            : "Room for something spontaneous"}
        </h3>
        <Sparkles size={18} aria-hidden="true" />
      </div>
      {!available ? (
        <p className="active-note" role="status">
          Saved inspiration couldn’t be loaded. You can still add your own plan.
        </p>
      ) : !ideas.length ? (
        <p className="active-note">
          {destination
            ? "No saved inspiration for this destination today."
            : "Choose a destination for today to see relevant saved ideas."}
        </p>
      ) : (
        <>
          <p className="active-note">
            Previously saved ideas for {destination}. Check details before you
            go.
          </p>
          <div className="active-ideas-grid">
            {ideas.slice(0, count).map((idea) => (
              <article key={idea.source + idea.id}>
                <span className="active-eyebrow">
                  {idea.source === "ai"
                    ? "Saved suggestion · unverified"
                    : "Your saved idea"}
                </span>
                <h4>{idea.title}</h4>
                {idea.note && <p>{idea.note}</p>}
                {canEdit && (
                  <button
                    type="button"
                    className="active-action-button"
                    disabled={!!busy || !online}
                    onClick={() => void add(idea)}
                    aria-label={`Add ${idea.title} to today`}
                  >
                    {busy === idea.id ? "Adding…" : "+ Add to today"}
                  </button>
                )}
              </article>
            ))}
          </div>
          {count < ideas.length && (
            <button
              type="button"
              className="active-action-button"
              disabled={!!busy}
              onClick={() => setCount((c) => c + 2)}
            >
              More inspiration <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="active-note">
          {error}
        </p>
      )}
      {!online && (
        <p className="active-note" role="status">
          You’re offline. Saved plans remain available; reconnect to add an
          idea.
        </p>
      )}
      {canEdit && (
        <LinkComponent
          className="active-text-link"
          href={`${href}?view=add&kind=activity&day=${day}`}
        >
          Add a plan <ArrowRight size={15} aria-hidden="true" />
        </LinkComponent>
      )}
    </section>
  );
}
export function ActiveOverview({
  trip,
  segments,
  bookings,
  tasks,
  personalReminders = [],
  savedIdeas = [],
  ideasAvailable = true,
  now,
  initialPlan,
  role,
  shareAction,
  mapCard,
  LinkComponent = "a",
  mutate,
  onRefresh,
}: ActiveOverviewProps) {
  const clock = useTripClock();
  const [scheduled, setScheduled] = useState<Record<string, boolean>>({});
  const plan =
    initialPlan && clock === null
      ? initialPlan
      : duringTripPlan(
          trip,
          segments,
          bookings,
          clock === null ? new Date(now) : new Date(clock),
        );
  const base = `/trips/${trip.id}`;
  const ideas = activeInspiration(plan, segments, savedIdeas).filter(
    (i) => !scheduled[i.id],
  );
  const reminders = [
    ...tasks
      .filter(
        (t) =>
          !t.done &&
          t.due_date &&
          t.due_date <= plan.day &&
          (!t.booking_id ||
            bookings?.some(
              (b) =>
                b.id === t.booking_id &&
                ["unpaid", "partial"].includes(b.payment_status) &&
                b.reservation_status !== "cancelled",
            )),
      )
      .map((t) => ({
        id: t.id,
        title: t.title,
        due: t.due_date,
        href: t.booking_id
          ? `${base}?view=bookings&edit=${t.booking_id}`
          : `${base}?view=prep&group=shared#task-${t.id}`,
      })),
    ...personalReminders
      .filter((r) => !r.done && r.due && r.due <= plan.day)
      .map((r) => ({
        id: r.id,
        title: r.title,
        due: r.due,
        href: `${base}?view=prep#reminder-${r.id}`,
      })),
  ]
    .sort((a, b) => (a.due || "").localeCompare(b.due || ""))
    .slice(0, 3);
  async function add(idea: ActiveIdea) {
    if (!mutate || role === "viewer" || scheduled[idea.id]) return false;
    const result = await mutate(idea.command);
    if (result.error || !result.id) return false;
    setScheduled((previous) => ({
      ...previous,
      [idea.id]: true,
    }));
    onRefresh?.();
    return true;
  }
  if (
    lifecycle(
      trip.start_date,
      trip.end_date,
      trip.timezone,
      clock === null ? new Date(now) : new Date(clock),
    ) !== "traveling"
  )
    return (
      <p role="status">
        Updating your trip Overview…{" "}
        <LinkComponent href={`${base}?view=hub`}>Open Overview</LinkComponent>
      </p>
    );
  return (
    <div className="trip-overview active-overview">
      <header className="overview-header">
        <div className="overview-heading">
          <div className="overview-title-line">
            <h1>{trip.name}</h1>
            {shareAction || (
              <details className="overview-actions">
                <summary aria-label="Trip actions">•••</summary>
                <nav aria-label="Trip management">
                  {role !== "viewer" && (
                    <>
                      <LinkComponent href={`${base}?view=settings`}>
                        Edit trip
                      </LinkComponent>
                      <LinkComponent href={`${base}?view=destinations`}>
                        Manage destinations
                      </LinkComponent>
                    </>
                  )}
                  {role === "owner" && (
                    <LinkComponent href={`${base}?view=people`}>
                      Manage travelers
                    </LinkComponent>
                  )}
                </nav>
              </details>
            )}
          </div>
          <p className="overview-date-line">
            {new Intl.DateTimeFormat("en", {
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            }).formatRange(
              new Date(trip.start_date + "T12:00:00Z"),
              new Date(trip.end_date + "T12:00:00Z"),
            )}
          </p>
        </div>
      </header>
      {role === "viewer" && (
        <p className="overview-viewer-note" role="status">
          You have view-only access to this shared trip.
        </p>
      )}
      <section className="active-welcome">
        <p className="active-eyebrow">
          <CalendarDays size={14} aria-hidden="true" />
          {plan.dateLabel}
          {plan.dayNumber && ` · Day ${plan.dayNumber}`}
        </p>
        <h2>{plan.transition ? "On to your next stop." : plan.greeting}</h2>
        <p>
          {plan.transition ||
            (plan.destination
              ? "Here’s your day, at your pace."
              : "Your saved plans for today.")}
        </p>
        <small>{plan.timezone} · Based on saved trip dates</small>
      </section>
      {!!reminders.length && (
        <section className="active-due" aria-label="Due reminders">
          <h2>Due for your attention</h2>
          {reminders.map((r) => (
            <LinkComponent key={r.id} href={r.href}>
              <span>
                {r.title}
                <small>{dueLabel(r.due, plan.day)}</small>
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </LinkComponent>
          ))}
        </section>
      )}
      <div className="active-content-grid">
        <div className="active-main-column">
          <DuringTripSections
            plan={plan}
            tripId={trip.id}
            role={role}
            LinkComponent={LinkComponent}
            compact
          />
          {!plan.hasActivities && (
            <Inspiration
              key={`${trip.id}:${plan.day}:${plan.destinationId || "unknown"}`}
              ideas={ideas}
              canEdit={role !== "viewer" && !!mutate}
              available={ideasAvailable}
              day={plan.day}
              destination={plan.destination}
              href={base}
              LinkComponent={LinkComponent}
              onAdd={add}
            />
          )}
        </div>
        <aside className="active-support" aria-label="Trip details">
          {!!plan.stays.length && (
            <section className="active-support-card">
              <BedDouble size={20} aria-hidden="true" />
              <h2>Your stay</h2>
              {plan.stays.map((b) => (
                <LinkComponent
                  key={b.id}
                  href={`${base}?view=bookings&edit=${b.id}`}
                >
                  {b.title}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </LinkComponent>
              ))}
            </section>
          )}
          {plan.next && (
            <section className="active-support-card active-next">
              <p className="active-eyebrow">{plan.next.start_date}</p>
              <h2>Next saved reservation</h2>
              <LinkComponent
                href={`${base}?view=bookings&edit=${plan.next.id}`}
              >
                {plan.next.title}
                <ArrowUpRight size={15} aria-hidden="true" />
              </LinkComponent>
              {plan.next.local_time && (
                <p className="active-note">
                  {plan.next.local_time.slice(0, 5)} · {plan.next.timezone}
                </p>
              )}
            </section>
          )}
          {mapCard || (
            <section className="active-support-card active-map-access">
              <MapPin size={20} aria-hidden="true" />
              <h2>Your trip, mapped</h2>
              <LinkComponent
                className="active-text-link"
                href={`${base}?view=map`}
              >
                Open trip map <ArrowRight size={16} aria-hidden="true" />
              </LinkComponent>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
