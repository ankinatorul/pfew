import { z } from "zod";
import { days, type Trip, type Segment } from "./domain";
import type { Booking, Task } from "./essentials";
import { mapSavedDestinations } from "./trip-map";
import { destinationEntries } from "./destination-management";
import { officialSources } from "./research-catalog";
import type { PersonalPrepState } from "./personal-prep";

export type PrepBooking = Booking & { payment_due_date?: string | null };
export type PrepSuggestion = {
  key: string;
  evidence: string;
  title: string;
  detail: string;
  href: string;
  action: string;
  due: string | null;
  source: "suggestion" | "payment";
  official?: { name: string; url: string };
};
const date = (value: unknown): value is string =>
  z.iso.date().safeParse(value).success;
const transportCategories = [
  "flight",
  "ferry",
  "ground transport",
  "car rental",
];
const activeBooking = (b: Booking) => b.reservation_status !== "cancelled";
export function prepToday(zone: string, now = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
export function dueLabel(due: string | null, today: string) {
  return !due
    ? ""
    : due < today
      ? `Overdue · ${due}`
      : due === today
        ? "Due today"
        : `Due ${due}`;
}
export function smartPrep(
  trip: Trip,
  segments: Segment[],
  bookings: PrepBooking[],
  tasks: Task[],
): PrepSuggestion[] {
  const base = `/trips/${trip.id}`;
  const suggestions: PrepSuggestion[] = [];
  const add = (
    key: string,
    evidence: unknown,
    title: string,
    detail: string,
    href: string,
    action: string,
    due: string | null = null,
    source: PrepSuggestion["source"] = "suggestion",
    official?: PrepSuggestion["official"],
  ) =>
    suggestions.push({
      key,
      evidence: JSON.stringify(evidence),
      title,
      detail,
      href: base + href,
      action,
      due,
      source,
      official,
    });
  const stops = destinationEntries(trip, segments).map((d) => ({
    id: d.id,
    title: d.title,
    location_id: d.locationId,
    start_date: d.start,
    end_date: d.end,
  }));
  const validStop = (s: (typeof stops)[number]) =>
    date(s.start_date) &&
    date(s.end_date) &&
    s.end_date >= s.start_date &&
    s.start_date >= trip.start_date &&
    s.end_date <= trip.end_date;
  for (let i = 1; i < stops.length; i++) {
    const before = stops[i - 1],
      after = stops[i];
    // Only consecutive, dated, non-overlapping stops with an unambiguous handoff.
    if (
      !validStop(before) ||
      !validStop(after) ||
      before.end_date > after.start_date ||
      (Date.parse(after.start_date) - Date.parse(before.end_date)) / 86400000 >
        1 ||
      !before.location_id ||
      !after.location_id ||
      before.location_id === after.location_id ||
      stops.some(
        (s) =>
          s.id !== before.id &&
          s.id !== after.id &&
          validStop(s) &&
          s.start_date <= after.start_date &&
          s.end_date >= before.end_date,
      )
    )
      continue;
    const matching = (
      start: string,
      end: string,
      from?: string | null,
      to?: string | null,
      origin?: string,
      destination?: string,
    ) =>
      date(start) &&
      date(end) &&
      start >= before.end_date &&
      end <= after.start_date &&
      ((from === before.location_id && to === after.location_id) ||
        (origin?.trim().toLowerCase() === before.title.trim().toLowerCase() &&
          destination?.trim().toLowerCase() ===
            after.title.trim().toLowerCase()));
    const hasTransport =
      segments.some(
        (s) =>
          s.kind === "transport" &&
          s.status !== "idea" &&
          matching(
            s.start_date,
            s.end_date,
            s.location_id,
            s.arrival_location_id,
            s.origin,
            s.arrival_location,
          ),
      ) ||
      bookings.some(
        (b) =>
          activeBooking(b) &&
          transportCategories.includes(b.category) &&
          matching(
            b.start_date,
            b.end_date,
            b.location_id,
            b.end_location_id,
            b.origin,
            b.destination,
          ),
      );
    const ambiguous = (
      start: string,
      end: string,
      from?: string | null,
      to?: string | null,
      origin?: string,
      destination?: string,
    ) =>
      date(start) &&
      date(end) &&
      start <= after.start_date &&
      end >= before.end_date &&
      !((from && to) || (origin?.trim() && destination?.trim()));
    const ambiguousTransport =
      segments.some(
        (s) =>
          s.kind === "transport" &&
          s.status !== "idea" &&
          ambiguous(
            s.start_date,
            s.end_date,
            s.location_id,
            s.arrival_location_id,
            s.origin,
            s.arrival_location,
          ),
      ) ||
      bookings.some(
        (b) =>
          activeBooking(b) &&
          transportCategories.includes(b.category) &&
          ambiguous(
            b.start_date,
            b.end_date,
            b.location_id,
            b.end_location_id,
            b.origin,
            b.destination,
          ),
      );
    if (!hasTransport && !ambiguousTransport)
      add(
        `transport:${before.id}:${after.id}`,
        [
          before.location_id,
          after.location_id,
          before.end_date,
          after.start_date,
        ],
        `${before.title} → ${after.title}`,
        `No transport added for ${after.start_date}. Add your journey if you want it handy.`,
        `?view=add&kind=transport&day=${after.start_date}`,
        "Add transport",
      );
  }
  for (const booking of bookings.filter(activeBooking)) {
    if (
      !["unpaid", "partial"].includes(booking.payment_status) ||
      !date(booking.payment_due_date)
    )
      continue;
    // The existing payment reminder remains the single source record. No writes here.
    const reminder = tasks.find((t) => t.booking_id === booking.id);
    if (reminder?.done) continue;
    add(
      `payment:${booking.id}`,
      [
        booking.payment_status,
        booking.payment_due_date,
        booking.price,
        booking.paid_amount,
      ],
      `Payment · ${booking.title}`,
      "An outstanding payment has a saved due date. Review the booking before paying.",
      `?view=bookings&edit=${booking.id}`,
      "View booking",
      booking.payment_due_date,
      "payment",
    );
  }
  if (
    date(trip.start_date) &&
    date(trip.end_date) &&
    trip.end_date > trip.start_date
  ) {
    const stays = [
      ...segments.filter((s) => s.kind === "stay" && s.status !== "idea"),
      ...bookings.filter(
        (b) => b.category === "accommodation" && activeBooking(b),
      ),
    ].filter(
      (s) =>
        date(s.start_date) && date(s.end_date) && s.end_date >= s.start_date,
    );
    const gaps = days(trip.start_date, trip.end_date)
      .slice(0, -1)
      .filter(
        (day) => !stays.some((s) => s.start_date <= day && s.end_date > day),
      );
    if (gaps.length)
      add(
        "accommodation",
        gaps,
        "Check your stay plans",
        `${gaps.length} ${gaps.length === 1 ? "night has" : "nights have"} no saved accommodation. You may not need a stay every night.`,
        "?view=stays",
        "Review stays",
      );
  }
  const locations = mapSavedDestinations(trip);
  const countryIds = [
    ...new Set(
      [...stops.map((s) => s.location_id), ...locations.map((l) => l.id)]
        .map((id) => id?.split(":")[1])
        .filter(
          (code): code is string =>
            !!code && /^[A-Z]{2}$/.test(code) && code !== "ZZ",
        ),
    ),
  ];
  if (countryIds.length) {
    add(
      "passport",
      [trip.start_date, trip.end_date, [...countryIds].sort()],
      "Check passport validity",
      "If you’re traveling abroad, check the document you’ll use against official guidance for your nationality and route.",
      "?view=research",
      "Review official sources",
    );
    for (const code of countryIds) {
      // These destination portals were checked on 18 December 2026. Other locations
      // use the existing Research flow rather than generating unverified URLs.
      const official = ["GB", "FR", "JP", "SG", "TH"].includes(code)
        ? officialSources.find((s) => s.id === code.toLowerCase() + "-entry")
        : undefined;
      add(
        `entry:${code}`,
        [trip.start_date, trip.end_date, code],
        `Check entry formalities · ${code}`,
        "Check any visa, transit or arrival formalities that apply to your nationality, dates, purpose and entry route.",
        "?view=research",
        "Review entry guidance",
        null,
        "suggestion",
        official,
      );
    }
  }
  return suggestions;
}
export function visiblePrep(
  suggestions: PrepSuggestion[],
  state: PersonalPrepState,
) {
  return suggestions.filter(
    (s) =>
      !state.decisions.some(
        (d) => d.key === s.key && d.evidence === s.evidence,
      ),
  );
}
export type PrepPreviewItem = {
  key: string;
  title: string;
  href: string;
  due: string | null;
};
export function prepPreview(
  tripId: string,
  suggestions: PrepSuggestion[],
  state: PersonalPrepState,
  tasks: Task[],
  today: string,
) {
  const items: PrepPreviewItem[] = [
    ...visiblePrep(suggestions, state),
    ...state.reminders
      .filter((r) => !r.done)
      .map((r) => ({
        key: r.id,
        title: r.title,
        due: r.due,
        href: `/trips/${tripId}?view=prep#reminder-${r.id}`,
      })),
    ...tasks
      .filter((t) => !t.done && !t.booking_id)
      .map((t) => ({
        key: t.id,
        title: t.title,
        due: t.due_date,
        href: `/trips/${tripId}?view=prep&group=shared#task-${t.id}`,
      })),
  ];
  // Booking-linked tasks are represented by their actual booking/payment above,
  // including when a personal decision has hidden that suggestion.
  const sorted = items.sort(
    (a, b) =>
      (a.due || "9999").localeCompare(b.due || "9999") ||
      a.title.localeCompare(b.title),
  );
  return {
    urgent: sorted.filter((i) => i.due && i.due <= today),
    items: sorted,
  };
}
export function upcomingBookings(bookings: Booking[], today: string) {
  return bookings
    .filter(
      (b) => activeBooking(b) && date(b.start_date) && b.start_date >= today,
    )
    .sort(
      (a, b) =>
        a.start_date.localeCompare(b.start_date) ||
        a.local_time.localeCompare(b.local_time) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 3);
}
