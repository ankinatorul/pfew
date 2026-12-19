import { z } from "zod";
export const tripSchema = z
  .object({
    name: z
      .string()
      .trim()
      .max(120)
      .transform((v) => v || "Untitled adventure"),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    timezone: z.string().refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Choose a valid IANA time zone"),
    travelers: z.coerce.number().int().min(1).max(100),
    style: z.enum(["Budget", "Comfort", "Luxury"]),
    currency: z.string().regex(/^[A-Z]{3}$/),
    budget: z.preprocess(
      (v) => (v === "" || v === null ? null : v),
      z.coerce.number().nonnegative().nullable(),
    ),
  })
  .refine((v) => v.end_date >= v.start_date, {
    message: "End date must follow start date",
    path: ["end_date"],
  });
export const segmentSchema = z
  .object({
    trip_id: z.uuid(),
    destination_id: z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.uuid().nullable(),
    ),
    kind: z.enum(["destination", "stay", "transport", "activity", "note"]),
    duration_minutes: z
      .preprocess(
        (v) => (v === "" || v === undefined ? null : v),
        z.coerce.number().int().min(1).max(1440).nullable(),
      )
      .optional(),
    location_id: z.string().max(2048).nullable().optional(),
    location_label: z.string().max(500).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    arrival_location_id: z.string().max(2048).nullable().optional(),
    arrival_location_label: z.string().max(500).nullable().optional(),
    arrival_latitude: z.number().min(-90).max(90).nullable().optional(),
    arrival_longitude: z.number().min(-180).max(180).nullable().optional(),
    title: z.string().trim().min(1).max(200),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    local_time: z.union([z.literal(""), z.iso.time({ precision: -1 })]),
    timezone: z.string().refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }),
    status: z.enum(["planned", "confirmed", "idea"]),
    notes: z.string().max(4000),
    address: z.string().max(500).default(""),
    provider: z.string().max(200).default(""),
    reference: z.string().max(200).default(""),
    origin: z.string().max(500).default(""),
    arrival_location: z.string().max(500).default(""),
    arrival_time: z
      .union([z.literal(""), z.iso.time({ precision: -1 })])
      .default(""),
    arrival_timezone: z
      .string()
      .refine((v) => {
        if (!v) return true;
        try {
          new Intl.DateTimeFormat("en", { timeZone: v });
          return true;
        } catch {
          return false;
        }
      })
      .default(""),
    transport_mode: z
      .enum([
        "",
        "flight",
        "train",
        "ferry",
        "transfer",
        "rental car",
        "bus",
        "other",
      ])
      .default(""),
    position: z.coerce.number().int().nonnegative().default(0),
  })
  .refine((v) => v.end_date >= v.start_date, {
    message: "End date must follow start date",
  });
export function days(start: string, end: string) {
  const out: string[] = [];
  for (
    let d = new Date(start + "T12:00:00Z");
    d <= new Date(end + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    out.push(d.toISOString().slice(0, 10));
    if (out.length >= 730) break;
  }
  return out;
}
export function lifecycle(
  start: string,
  end: string,
  zone: string,
  now = new Date(),
) {
  if (
    !z.iso.date().safeParse(start).success ||
    !z.iso.date().safeParse(end).success ||
    end < start
  )
    return "unknown";
  try {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    return today < start ? "upcoming" : today > end ? "past" : "traveling";
  } catch {
    return "unknown";
  }
}
export type Trip = {
  id: string;
  name: string;
  owner_id?: string;
  trip_revision?: number;
  draft_revision?: number;
  creation_state?: "draft" | "finalized";
  theme?: string;
  draft_data?: Record<string, unknown>;
  start_date: string;
  end_date: string;
  timezone: string;
  travelers: number;
  style: string;
  currency: string;
  budget: number | null;
};
export type Segment = {
  itinerary_revision?: number;
  updated_at?: string;
  id: string;
  trip_id: string;
  kind: string;
  title: string;
  start_date: string;
  end_date: string;
  local_time: string;
  timezone: string;
  status: string;
  notes: string;
  address: string;
  provider: string;
  reference: string;
  origin: string;
  arrival_location: string;
  arrival_time: string;
  arrival_timezone: string;
  transport_mode: string;
  position: number;
  destination_id: string | null;
  duration_minutes?: number | null;
  google_place_id?: string | null;
  location_id?: string | null;
  location_label?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  arrival_location_id?: string | null;
  arrival_location_label?: string | null;
};

export const destinationSchema = z
  .object({
    title: z.string().trim().min(1, "Choose a destination location").max(200),
    location_id: z.string().max(2048).default(""),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    timezone: z.string().refine((v) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Choose a valid destination time zone"),
  })
  .refine((v) => v.end_date >= v.start_date, {
    message: "Destination end date must follow its start date",
  });
export function parseDestinations(form: FormData, start: string, end: string) {
  const names = form.getAll("destination_name");
  const result = z
    .array(destinationSchema)
    .max(32)
    .parse(
      names.map((title, i) => ({
        title,
        start_date: form.getAll("destination_start")[i],
        end_date: form.getAll("destination_end")[i],
        timezone: form.getAll("destination_timezone")[i],
        location_id: form.getAll("destination_location_id")[i] || "",
      })),
    );
  if (result.some((d) => d.start_date < start || d.end_date > end))
    throw new Error("Destination dates must be within the trip.");
  return result;
}
export function validationMessage(error: unknown) {
  return error instanceof z.ZodError
    ? error.issues.map((i) => i.message).join(". ")
    : error instanceof Error
      ? error.message
      : "Please check your details.";
}

export function nextTrip(trips: Trip[], now = new Date()) {
  const ordered = trips
    .filter((t) => t.creation_state !== "draft")
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  return (
    ordered.find(
      (t) =>
        lifecycle(t.start_date, t.end_date, t.timezone, now) === "traveling",
    ) ||
    ordered.find(
      (t) =>
        lifecycle(t.start_date, t.end_date, t.timezone, now) === "upcoming",
    ) ||
    null
  );
}
export function departureCountdown(trip: Trip, now = new Date()) {
  if (
    trip.creation_state === "draft" ||
    lifecycle(trip.start_date, trip.end_date, trip.timezone, now) === "unknown"
  )
    return 0;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: trip.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return Math.max(
    0,
    Math.round((Date.parse(trip.start_date) - Date.parse(today)) / 86400000),
  );
}

export function tripDateLabel(start: string | null, end: string | null) {
  const format = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const a = z.iso.date().safeParse(start).success
    ? new Date(start + "T12:00:00Z")
    : null;
  const b = z.iso.date().safeParse(end).success
    ? new Date(end + "T12:00:00Z")
    : null;
  if (a && b)
    return a <= b ? format.formatRange(a, b) : "Review the saved dates";
  return a
    ? `From ${format.format(a)} · return date not set`
    : b
      ? `Until ${format.format(b)} · departure date not set`
      : "Dates not set";
}
