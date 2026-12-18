import type { Trip, Segment } from "./domain";
import type { Booking } from "./essentials";
import { days } from "./domain";
import { prepToday } from "./smart-prep";
import { destinationEntries } from "./destination-management";
import { localInstant, savedSchedule } from "./schedule";
import { Temporal } from "@js-temporal/polyfill";

export type TodayPlanItem = {
  event:
    "activity" | "note" | "transport" | "booking" | "check-in" | "check-out";
  position: number;
  id: string;
  source: "booking" | "segment";
  title: string;
  status: string;
  confirmed: boolean;
  time: string;
  savedTime: string;
  arrival: string;
  timeUncertain: boolean;
  start: number | null;
  day: string;
  location: string;
  provider: string;
  reference: string;
  spansToday: boolean;
  linkedDay?: string;
  linkedStatus?: string;
  linkedMismatch: boolean;
};

export function activeDayContext(trip: Trip, segments: Segment[], now: Date) {
  const validZone = (zone: string) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  };
  const fallbackZone = validZone(trip.timezone) ? trip.timezone : "UTC";
  const candidates = destinationEntries(trip, segments).flatMap((d) => {
    const raw = Array.isArray(trip.draft_data?.destinations)
      ? trip.draft_data.destinations
      : [];
    const timezone =
      segments.find((s) => s.id === d.id)?.timezone ||
      raw.find((s) => s?.id === d.locationId)?.timezone ||
      fallbackZone;
    if (
      !validZone(timezone) ||
      !/^\d{4}-\d\d-\d\d$/.test(d.start) ||
      !/^\d{4}-\d\d-\d\d$/.test(d.end) ||
      d.end < d.start
    )
      return [];
    try {
      if (
        Temporal.PlainDate.compare(
          Temporal.PlainDate.from(d.end),
          Temporal.PlainDate.from(d.start),
        ) < 0
      )
        return [];
    } catch {
      return [];
    }
    const today = prepToday(timezone, now);
    return d.start <= today && d.end >= today ? [{ ...d, timezone }] : [];
  });
  const destination =
    candidates.length === 1
      ? {
          id:
            candidates[0].source === "saved"
              ? candidates[0].locationId
              : candidates[0].id,
          title: candidates[0].title,
          timezone: candidates[0].timezone,
          locationId: candidates[0].locationId,
        }
      : null;
  const timezone = destination?.timezone || fallbackZone,
    today = prepToday(timezone, now);
  const ordered = [...candidates].sort(
    (a, b) => a.start.localeCompare(b.start) || a.order - b.order,
  );
  const transition =
    ordered.length === 2 &&
    ordered[0].end === today &&
    ordered[1].start === today &&
    ordered[0].start < today &&
    ordered[1].end > today &&
    ordered[0].locationId !== ordered[1].locationId
      ? `${ordered[0].title} → ${ordered[1].title}`
      : null;
  return {
    destination,
    timezone,
    today,
    transition,
    dayNumber: days(trip.start_date, trip.end_date).indexOf(today) + 1,
  };
}

// Today's list includes earlier plans as well as future ones, unlike the
// existing "next event" helper. Reuse saved instants/intervals for chronology.
export function duringTripPlan(
  trip: Trip,
  segments: Segment[],
  bookings: Booking[] | null,
  now: Date,
) {
  const context = activeDayContext(trip, segments, now);
  const calendarDay = Temporal.PlainDate.from(context.today);
  // Calendar day boundaries also handle 23/25-hour days and skipped midnight.
  const windowStart = calendarDay.toZonedDateTime(
    context.timezone,
  ).epochMilliseconds;
  const windowEnd = calendarDay
    .add({ days: 1 })
    .toZonedDateTime(context.timezone).epochMilliseconds;
  const schedule = savedSchedule(segments, bookings || []);
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: context.timezone,
  });
  const records: TodayPlanItem[] = [];
  function stayEndpoint(
    item: Booking | Segment,
    source: "booking" | "segment",
    checkout: boolean,
  ) {
    const booking = source === "booking" ? (item as Booking) : null;
    const day = checkout ? item.end_date : item.start_date;
    const time = checkout
      ? booking?.end_local_time || (item as Segment).arrival_time || ""
      : item.local_time;
    const zone = checkout
      ? booking
        ? booking.end_timezone
        : (item as Segment).arrival_timezone
      : item.timezone;
    let instant: number | null = null;
    try {
      if (time && zone) instant = localInstant(day, time, zone);
    } catch {
      /* Saved ambiguous times stay unspecified. */
    }
    if (
      !(instant !== null
        ? instant >= windowStart && instant < windowEnd
        : day === context.today)
    )
      return;
    records.push({
      id: item.id,
      source,
      event: checkout ? "check-out" : "check-in",
      position: "position" in item ? item.position : 0,
      title: item.title,
      status: checkout ? "Check-out" : "Check-in",
      confirmed: booking?.reservation_status === "confirmed",
      time:
        instant !== null
          ? clock.format(new Date(instant))
          : time
            ? "Time needs checking"
            : "Time not set",
      savedTime: time ? `${day} · ${time} ${zone || "timezone not saved"}` : "",
      arrival: "",
      timeUncertain: !!time && instant === null,
      start: instant,
      day: item.start_date,
      location:
        item.location_label || ("address" in item ? item.address : "") || "",
      provider: item.provider,
      reference: item.reference,
      spansToday: false,
      linkedMismatch: false,
    });
  }
  function collect(item: Booking | Segment, source: "booking" | "segment") {
    const booking = source === "booking" ? (item as Booking) : null;
    const segment = source === "segment" ? (item as Segment) : null;
    if (booking?.reservation_status === "cancelled") return;
    if (booking?.category === "accommodation" || segment?.kind === "stay") {
      stayEndpoint(item, source, false);
      stayEndpoint(item, source, true);
      return;
    }
    const linked = booking?.segment_id
      ? segments.find(
          (record) =>
            record.id === booking.segment_id && record.status !== "idea",
        )
      : undefined;
    let start: number | null = null;
    if (item.local_time) {
      try {
        start = localInstant(item.start_date, item.local_time, item.timezone);
      } catch {
        /* A clock change or invalid saved zone/time needs review. */
      }
    }
    const interval =
      schedule.records.find(
        (record) => record.source === source && record.id === item.id,
      ) ||
      (segment
        ? schedule.records.find(
            (record) =>
              record.source === "booking" &&
              record.linkedId === segment.id &&
              record.start === start,
          )
        : undefined);
    const spansDates =
      item.start_date < item.end_date &&
      item.start_date <= context.today &&
      item.end_date >= context.today;
    const inWindow =
      start !== null && start >= windowStart && start < windowEnd;
    const overlapsWindow =
      !!interval && interval.start < windowEnd && interval.end > windowStart;
    // Multi-day records without a reliable interval are date context, not a
    // claim about opening hours, occupancy, or whether an activity is underway.
    if (!(
      inWindow ||
      overlapsWindow ||
      (!interval && spansDates) ||
      (start === null &&
        item.start_date <= context.today &&
        item.end_date >= context.today)
    ))
      return;
    const sameTime =
      linked &&
      start !== null &&
      (() => {
        try {
          return (
            localInstant(
              linked.start_date,
              linked.local_time,
              linked.timezone,
            ) === start
          );
        } catch {
          return false;
        }
      })();
    const linkedMismatch =
      !!linked &&
      (linked.start_date !== item.start_date ||
        linked.end_date !== item.end_date ||
        (linked.local_time || item.local_time
          ? !sameTime
          : linked.timezone !== item.timezone));
    const location = booking
      ? [booking.origin, booking.destination].filter(Boolean).join(" → ") ||
        booking.location_label ||
        linked?.location_label ||
        linked?.address ||
        ""
      : segment!.kind === "transport"
        ? [segment!.origin, segment!.arrival_location]
            .filter(Boolean)
            .join(" → ") ||
          segment!.location_label ||
          segment!.address
        : segment!.location_label || segment!.address;
    records.push({
      event: booking
        ? "booking"
        : segment!.kind === "transport"
          ? "transport"
          : segment!.kind === "note"
            ? "note"
            : "activity",
      position: segment?.position || 0,
      id: item.id,
      source,
      title: item.title,
      status: booking
        ? booking.reservation_status === "confirmed"
          ? "Confirmed reservation"
          : `Booking · status ${booking.reservation_status || "unknown"}`
        : segment!.status === "confirmed"
          ? "Confirmed plan"
          : `Planned ${segment!.kind}`,
      confirmed: booking
        ? booking.reservation_status === "confirmed"
        : segment!.status === "confirmed",
      time: inWindow
        ? clock.format(new Date(start!))
        : start !== null
          ? "Spans today"
          : item.local_time
            ? "Time needs checking"
            : "Time not set",
      savedTime: item.local_time
        ? `${item.start_date} · ${item.local_time} ${item.timezone}`
        : "",
      arrival: booking?.end_local_time
        ? `${booking.end_date} · ${booking.end_local_time} ${booking.end_timezone || "timezone not saved"}`
        : segment?.arrival_time
          ? `${segment.end_date} · ${segment.arrival_time} ${segment.arrival_timezone || "timezone not saved"}`
          : "",
      timeUncertain: !!item.local_time && start === null,
      start,
      day: item.start_date,
      location: location || "",
      provider: item.provider,
      reference: item.reference,
      spansToday: spansDates || (overlapsWindow && !inWindow),
      linkedDay: linked?.start_date,
      linkedStatus: linked?.status,
      linkedMismatch,
    });
  }
  for (const item of bookings || []) collect(item, "booking");
  for (const item of segments) {
    if (
      item.status !== "idea" &&
      ["activity", "note", "transport", "stay"].includes(item.kind)
    )
      collect(item, "segment");
  }
  const linkedIds = new Set(
    (bookings || [])
      .filter((booking) =>
        records.some(
          (record) => record.source === "booking" && record.id === booking.id,
        ),
      )
      .map((booking) => booking.segment_id),
  );
  const items = records
    .filter((item) => item.source !== "segment" || !linkedIds.has(item.id))
    .sort(
      (a, b) =>
        (a.start ?? Infinity) - (b.start ?? Infinity) ||
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );
  const ideas = context.destination?.id
    ? segments
        .filter(
          (item) =>
            item.status === "idea" &&
            item.kind !== "destination" &&
            item.destination_id === context.destination!.id,
        )
        .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
        .slice(0, 2)
        .map((item) => ({ id: item.id, title: item.title }))
    : [];
  return {
    transition:
      context.transition ||
      items.find((i) => i.event === "transport" && i.location.includes(" → "))
        ?.location ||
      null,
    destinationId: context.destination?.id || null,
    destinationLocationId: context.destination?.locationId || null,
    hasActivities: items.some(
      (i) =>
        i.event === "activity" ||
        (i.source === "booking" &&
          (bookings || []).some(
            (b) =>
              b.id === i.id &&
              segments.some(
                (s) =>
                  s.id === b.segment_id &&
                  s.kind === "activity" &&
                  s.status !== "idea",
              ),
          )),
    ),
    greeting: context.destination
      ? `Good ${Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: context.timezone }).format(now)) < 12 ? "morning" : Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: context.timezone }).format(now)) < 18 ? "afternoon" : "evening"}, ${context.destination.title}.`
      : "A day to make your own.",
    stays: (bookings || []).filter(
      (b) =>
        b.reservation_status !== "cancelled" &&
        b.category === "accommodation" &&
        b.start_date < context.today &&
        b.end_date > context.today &&
        !items.some((i) => i.source === "booking" && i.id === b.id),
    ),
    next:
      (bookings || [])
        .filter(
          (b) =>
            b.reservation_status !== "cancelled" &&
            /^\d{4}-\d\d-\d\d$/.test(b.start_date) &&
            b.start_date > context.today &&
            b.start_date <= calendarDay.add({ days: 2 }).toString(),
        )
        .sort(
          (a, b) =>
            a.start_date.localeCompare(b.start_date) ||
            a.local_time.localeCompare(b.local_time),
        )[0] || null,
    day: context.today,
    dateLabel: new Intl.DateTimeFormat("en", {
      dateStyle: "full",
      timeZone: "UTC",
    }).format(new Date(context.today + "T12:00:00Z")),
    timezone: context.timezone,
    destination: context.destination?.title || null,
    dayNumber: context.dayNumber > 0 ? context.dayNumber : null,
    items,
    bookingsAvailable: bookings !== null,
    ideas,
  };
}
export type DuringTripPlan = ReturnType<typeof duringTripPlan>;
