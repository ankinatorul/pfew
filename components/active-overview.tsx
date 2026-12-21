"use client";
import {
  useEffect,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from "react";
import {
  activeInspiration,
  transitInspiration,
  type ActiveIdea,
} from "../lib/active-inspiration";
import { lifecycle, type Segment, type Trip } from "../lib/domain";
import type { DuringTripPlan } from "../lib/during-trip";
import type { Booking, Task } from "../lib/essentials";
import type {
  ItineraryCommand,
  ItineraryIdea,
  ItineraryResult,
} from "../lib/itinerary-input";
import type { PersonalReminder } from "../lib/personal-prep";
import type { TripRole } from "../lib/trip-role";
import { useTripClock } from "../lib/use-trip-clock";
import { useOnline } from "./essentials/online";
import { simpleBookingType } from "../lib/simple-booking";
import { TripTimeline, type TimelineRow } from "./trip-timeline";
export type ActiveOverviewProps = {
  trip: Trip;
  segments: Segment[];
  bookings: Booking[] | null;
  tasks: Task[];
  personalReminders?: PersonalReminder[];
  savedIdeas?: ItineraryIdea[];
  ideasAvailable?: boolean;
  now: string;
  // Computed on the server for `now`; refreshed when the trip-local day or
  // greeting period passes, so the client never ships the Temporal polyfill.
  plan: DuringTripPlan;
  role: TripRole;
  shareAction?: ReactNode;
  costCard?: ReactNode;
  mapCard?: ReactNode;
  LinkComponent?: ElementType;
  mutate?: (command: ItineraryCommand) => Promise<ItineraryResult>;
  onRefresh?: () => void;
};
function Suggestions({
  ideas,
  enabled,
  onAdd,
}: {
  ideas: ActiveIdea[];
  enabled: boolean;
  onAdd: (idea: ActiveIdea) => Promise<boolean>;
}) {
  const [visible, setVisible] = useState(2);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const lock = useRef(false),
    online = useOnline();
  return (
    <>
      <div className="suggestions">
        {ideas.slice(0, visible).map((idea) => (
          <article key={idea.source + idea.id}>
            <strong>{idea.title}</strong>
            {idea.note && <p>{idea.note}</p>}
            {enabled && (
              <button
                className="suggest"
                disabled={!!busy || !online}
                aria-label={`Add ${idea.title} to today`}
                onClick={async () => {
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(idea.id);
                  setError("");
                  try {
                    if (!(await onAdd(idea)))
                      setError("Couldn’t save. Reconnect and retry.");
                  } catch {
                    setError("Couldn’t save. Reconnect and retry.");
                  } finally {
                    lock.current = false;
                    setBusy("");
                  }
                }}
              >
                {busy === idea.id ? "Adding…" : "+ Add to today"}
              </button>
            )}
          </article>
        ))}
      </div>
      {ideas.length > visible && (
        <button className="link" onClick={() => setVisible((v) => v + 2)}>
          More inspiration
        </button>
      )}
      {!online && (
        <p role="status" className="muted">
          You’re offline.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
// The plan only changes with time at trip-local midnight, at the greeting
// boundaries (12:00, 18:00) and when the trip's lifecycle changes.
function planPeriod(trip: Trip, zone: string, at: Date) {
  let day: string, hour: number;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "numeric",
      hourCycle: "h23",
    }).formatToParts(at);
    const part = (type: string) =>
      parts.find((p) => p.type === type)?.value || "";
    day = `${part("year")}-${part("month")}-${part("day")}`;
    hour = Number(part("hour"));
  } catch {
    day = at.toISOString().slice(0, 10);
    hour = at.getUTCHours();
  }
  return [
    day,
    hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening",
    lifecycle(trip.start_date, trip.end_date, trip.timezone, at),
  ].join("|");
}
export function ActiveOverview({
  trip,
  segments,
  bookings,
  savedIdeas = [],
  ideasAvailable = true,
  now,
  plan,
  role,
  shareAction,
  costCard,
  LinkComponent = "a",
  mutate,
  onRefresh,
}: ActiveOverviewProps) {
  const clock = useTripClock(),
    [scheduled, setScheduled] = useState<Record<string, boolean>>({});
  const instant = clock === null ? new Date(now) : new Date(clock);
  const current = planPeriod(trip, plan.timezone, instant),
    stale = current !== planPeriod(trip, plan.timezone, new Date(now)),
    requested = useRef<string | null>(null);
  useEffect(() => {
    // Ask the server for a fresh plan once per boundary, never in a loop.
    if (!stale || !onRefresh || requested.current === current) return;
    requested.current = current;
    onRefresh();
  }, [stale, current, onRefresh]);
  const ideas = (
    plan.transition
      ? transitInspiration(plan, segments, savedIdeas)
      : activeInspiration(plan, segments, savedIdeas)
  ).filter((i) => !scheduled[i.id]);
  const base = `/trips/${trip.id}`,
    transit = !!plan.transition,
    free = !plan.items.length;
  const tomorrow = new Date(
    new Date(plan.day + "T12:00:00Z").getTime() + 86400000,
  )
    .toISOString()
    .slice(0, 10);
  const rows: TimelineRow[] = plan.items.map((item) => {
    const booking = bookings?.find((b) => b.id === item.id),
      segment = segments.find((s) => s.id === (booking?.segment_id || item.id));
    return {
      key: item.event + item.source + item.id,
      title:
        item.event === "check-in"
          ? "Check in"
          : item.event === "check-out"
            ? "Check out"
            : item.title,
      time: item.time === "Time not set" ? "Anytime" : item.time,
      subtitle:
        item.event === "check-in" || item.event === "check-out"
          ? item.title
          : segment?.notes || item.location || "",
      kind:
        booking && item.event === "booking"
          ? simpleBookingType(booking.category).toLowerCase()
          : (segment as (Segment & { activity_category?: string }) | undefined)
                ?.activity_category === "Food & Drink"
            ? "food"
            : item.event,
      href:
        item.source === "booking"
          ? `${base}?view=bookings&edit=${item.id}`
          : undefined,
    };
  });
  async function add(idea: ActiveIdea) {
    if (!mutate || role === "viewer" || scheduled[idea.id]) return false;
    const result = await mutate(idea.command);
    if (result.error || !result.id) return false;
    setScheduled((v) => ({ ...v, [idea.id]: true }));
    onRefresh?.();
    return true;
  }
  if (
    lifecycle(trip.start_date, trip.end_date, trip.timezone, instant) !==
    "traveling"
  )
    return (
      <p role="status">
        Updating Overview…{" "}
        <LinkComponent href={base + "?view=hub"}>Open Overview</LinkComponent>
      </p>
    );
  const date = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(plan.day + "T12:00:00Z"));
  return (
    <div className="active-view">
      <p className="muted">
        {date}
        {plan.dayNumber ? ` · Day ${plan.dayNumber}` : ""}
      </p>
      <div className="hero">
        <div aria-hidden="true">{transit ? "▣" : "☀"}</div>
        <h1>{transit ? "On to the next adventure." : plan.greeting}</h1>
        {transit
          ? plan.transition
          : free
            ? "A whole day to make your own."
            : "Here’s what today has in store."}
      </div>
      <div className="row">
        <h3>Today</h3>
        <LinkComponent
          className="link"
          href={`${base}?view=itinerary&day=${plan.day}`}
        >
          Open itinerary
        </LinkComponent>
      </div>
      <div className="card">
        {!plan.bookingsAvailable && free ? (
          <p className="muted">Saved plans could not be loaded.</p>
        ) : free ? (
          <>
            <h3>No plans? No problem.</h3>
            <p className="muted">A little inspiration for today.</p>
            {ideas.length ? (
              <Suggestions
                ideas={ideas}
                enabled={role !== "viewer"}
                onAdd={add}
              />
            ) : (
              <>
                <p className="muted">
                  {ideasAvailable
                    ? "No saved suggestions for today."
                    : "Suggestions couldn’t be loaded."}
                </p>
                {role !== "viewer" && (
                  <LinkComponent
                    className="link"
                    href={`${base}?view=itinerary&day=${plan.day}`}
                  >
                    Add an activity
                  </LinkComponent>
                )}
              </>
            )}
          </>
        ) : (
          <TripTimeline rows={rows} LinkComponent={LinkComponent} />
        )}
      </div>
      {!plan.bookingsAvailable && (
        <p role="status" className="muted">
          Bookings could not be loaded.
        </p>
      )}
      {transit ? (
        ideas.length > 0 && (
          <div className="card">
            <h3>If you have a little time</h3>
            <p className="muted">
              Keep your transfer first. Only if time allows.
            </p>
            <Suggestions
              ideas={ideas}
              enabled={role !== "viewer"}
              onAdd={add}
            />
          </div>
        )
      ) : (
        <div className="support">
          <div className="card">
            <small>Your stay</small>
            <h3>{plan.stays[0]?.title || "No stay added"}</h3>
          </div>
          <div className="card pink">
            <small>Tomorrow</small>
            <h3>
              {plan.next?.start_date === tomorrow
                ? plan.next.title
                : "A day to explore"}
            </h3>
          </div>
        </div>
      )}
      {costCard}
      {shareAction}
      <div className="card map">
        <LinkComponent href={base + "?view=map"}>
          ⌖ Explore your map →
        </LinkComponent>
      </div>
    </div>
  );
}
