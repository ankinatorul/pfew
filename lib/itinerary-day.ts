import type { Trip } from "./domain";
import { duringTripPlan } from "./during-trip";
import type { Booking } from "./essentials";
import {
  activityEnd,
  dailyItinerary,
  dateRange,
  destinationForDay,
  itineraryDestinations,
  type ItineraryActivity,
} from "./itinerary";
import { localInstant } from "./schedule";

// Everything the itinerary screen derives for one selected day. Computed on the
// server so the client bundle does not ship the Temporal polyfill.
export function itineraryDay(
  trip: Trip,
  segments: ItineraryActivity[],
  bookings: Booking[],
  selected?: string,
) {
  const range = dateRange(trip, selected),
    day = range?.day || "";
  const instant = day
    ? new Date(localInstant(day, "12:00", trip.timezone))
    : new Date();
  const activityEnds: Record<string, string> = {};
  for (const segment of segments) {
    const end = activityEnd(segment);
    if (end) activityEnds[segment.id] = end;
  }
  return {
    range,
    day,
    tonight: tonightStay(trip, bookings, day),
    todos: dayTodos(segments, bookings, day),
    destinations: itineraryDestinations(trip, segments),
    context: destinationForDay(trip, segments, day),
    daily: dailyItinerary(trip, segments, bookings, day),
    plan: duringTripPlan(trip, segments, bookings, instant),
    activityEnds,
  };
}
export type ItineraryDay = ReturnType<typeof itineraryDay>;

// Where the traveller sleeps after `day`: accommodation bookings whose stay
// covers that night (check-in on or before the day, check-out after it).
// The final trip day has no night to cover unless a booking says otherwise.
export function tonightStay(trip: Trip, bookings: Booking[], day: string) {
  const stays = bookings
    .filter(
      (b) =>
        b.category === "accommodation" &&
        b.reservation_status !== "cancelled" &&
        /^\d{4}-\d\d-\d\d$/.test(b.start_date) &&
        b.start_date <= day &&
        b.end_date > day,
    )
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .map((b) => ({
      id: b.id,
      title: b.title,
      location: b.location_label || b.destination || "",
    }));
  return { stays, needed: !!day && day < trip.end_date };
}

// The day's to-do list: untimed activities and notes saved for exactly that
// day. Booking-linked plans stay in the schedule; adding a time to a to-do
// moves it into the schedule too.
export function dayTodos(
  segments: ItineraryActivity[],
  bookings: Booking[],
  day: string,
) {
  return segments
    .filter(
      (s) =>
        (s.kind === "activity" || s.kind === "note") &&
        s.status !== "idea" &&
        s.start_date === day &&
        s.end_date === day &&
        !s.local_time &&
        !bookings.some((b) => b.segment_id === s.id),
    )
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    .map((s) => ({
      id: s.id,
      title: s.title,
      notes: s.notes || "",
      done: !!s.completed_at,
      revision: s.itinerary_revision || 0,
    }));
}
export type DayTodo = ReturnType<typeof dayTodos>[number];
