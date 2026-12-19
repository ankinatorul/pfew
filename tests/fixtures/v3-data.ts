import {
  overviewTrip,
  overviewSegment,
  overviewBooking,
} from "./trip-overview";
import type { Trip, Segment } from "../../lib/domain";
import type { ManagedBooking } from "../../lib/booking-budget";
import type { ItineraryIdea } from "../../lib/itinerary";
import { emptyPersonalPrep, type PrepSnapshot } from "../../lib/personal-prep";
import { smartPrep } from "../../lib/smart-prep";
export const ids = {
  upcoming: "11111111-1111-4111-8111-111111111111",
  active: "11111111-1111-4111-8111-111111111112",
  past: "11111111-1111-4111-8111-111111111113",
  draft: "11111111-1111-4111-8111-111111111114",
};
export const destinations = [
  {
    id: "geo:TH:bangkok",
    label: "Bangkok",
    city: "Bangkok",
    country: "Thailand",
    latitude: 13.7563,
    longitude: 100.5018,
    timezone: "Asia/Bangkok",
    source: "coordinates" as const,
  },
  {
    id: "geo:TH:chiang-mai",
    label: "Chiang Mai",
    city: "Chiang Mai",
    country: "Thailand",
    latitude: 18.7883,
    longitude: 98.9853,
    timezone: "Asia/Bangkok",
    source: "coordinates" as const,
  },
  {
    id: "geo:TH:ao-nang",
    label: "Ao Nang",
    city: "Ao Nang",
    country: "Thailand",
    latitude: 8.0355,
    longitude: 98.8224,
    timezone: "Asia/Bangkok",
    source: "coordinates" as const,
  },
];
export const trips: Trip[] = [
  {
    ...overviewTrip,
    id: ids.upcoming,
    owner_id: "v3-owner",
    name: "Tropical holiday",
    start_date: "2026-12-26",
    end_date: "2027-01-15",
    timezone: "Asia/Bangkok",
    theme: "Tropical",
    creation_state: "finalized",
    draft_data: { destinations },
  },
  {
    ...overviewTrip,
    id: ids.active,
    owner_id: "v3-owner",
    name: "Thailand escape",
    start_date: "2026-12-26",
    end_date: "2027-01-15",
    timezone: "Asia/Bangkok",
    theme: "Tropical",
    creation_state: "finalized",
    draft_data: { destinations },
  },
  {
    ...overviewTrip,
    id: ids.past,
    owner_id: "v3-owner",
    name: "Lisbon weekend",
    start_date: "2026-10-02",
    end_date: "2026-10-05",
    timezone: "Europe/Lisbon",
    creation_state: "finalized",
    draft_data: {
      destinations: [
        {
          ...destinations[0],
          id: "geo:PT:lisbon",
          label: "Lisbon",
          city: "Lisbon",
          country: "Portugal",
          latitude: 38.7223,
          longitude: -9.1393,
          timezone: "Europe/Lisbon",
        },
      ],
    },
  },
];
export function segments(trip: Trip): Segment[] {
  if (trip.id === ids.past)
    return [
      overviewSegment({
        trip_id: trip.id,
        title: "Lisbon",
        start_date: trip.start_date,
        end_date: trip.end_date,
        timezone: trip.timezone,
        latitude: 38.7223,
        longitude: -9.1393,
        location_id: "geo:PT:lisbon",
      }),
    ];
  return [
    ...destinations.map((d, i) =>
      overviewSegment({
        id: `22222222-2222-4222-8222-22222222222${i}`,
        trip_id: trip.id,
        title: d.city,
        start_date: ["2026-12-26", "2026-12-30", "2027-01-04"][i],
        end_date: ["2026-12-30", "2027-01-04", "2027-01-15"][i],
        position: i,
        timezone: trip.timezone,
        location_id: d.id,
        latitude: d.latitude,
        longitude: d.longitude,
      }),
    ),
    ...[
      ["Wat Arun", "09:30", "Temple visit"],
      ["Lunch by the river", "12:30", "Lunch"],
      ["Chinatown", "17:00", "Explore the neighborhood"],
    ].map(([title, time, notes], i) =>
      overviewSegment({
        id: `22222222-2222-4222-8222-22222222223${i}`,
        trip_id: trip.id,
        kind: "activity",
        ...{ activity_category: i === 1 ? "Food & Drink" : "Sightseeing" },
        title,
        start_date: "2026-12-28",
        end_date: "2026-12-28",
        timezone: trip.timezone,
        local_time: time,
        notes,
        position: i,
        destination_id: "22222222-2222-4222-8222-222222222220",
      }),
    ),
  ];
}
const managedBooking = (part: Partial<ManagedBooking>) => ({
  ...overviewBooking(part),
  ...part,
});
export function bookings(trip: Trip): ManagedBooking[] {
  if (trip.id === ids.past) return [];
  const base = {
    trip_id: trip.id,
    verification: "user confirmed" as const,
    reservation_status: "confirmed" as const,
    finance_revision: 0,
    timezone: trip.timezone,
    end_timezone: trip.timezone,
    paid_amount: 0,
    currency: "EUR",
    payment_arrangement: "unspecified",
  };
  return [
    managedBooking({
      ...base,
      id: "33333333-3333-4333-8333-333333333330",
      title: "Casa Vimaya Riverside",
      start_date: "2026-12-26",
      end_date: "2026-12-30",
      price: 320,
      payment_status: "unpaid",
      payment_due_date: "2026-12-22",
      payment_arrangement: "due_date",
      location_id: destinations[0].id,
      latitude: 13.7563,
      longitude: 100.5018,
    }),
    managedBooking({
      ...base,
      id: "33333333-3333-4333-8333-333333333331",
      title: "Flight to Chiang Mai",
      category: "flight",
      start_date: "2026-12-30",
      end_date: "2026-12-30",
      local_time: "14:30",
      end_local_time: "15:45",
      origin: "Bangkok",
      destination: "Chiang Mai",
      price: 86,
      payment_status: "paid",
      location_id: destinations[0].id,
      end_location_id: destinations[1].id,
    }),
    managedBooking({
      ...base,
      id: "33333333-3333-4333-8333-333333333332",
      title: "Your next stay",
      start_date: "2026-12-30",
      end_date: "2027-01-16",
      local_time: "16:30",
      end_local_time: "11:00",
      price: 210,
      payment_status: "unpaid",
      payment_arrangement: "property",
      location_id: destinations[1].id,
    }),
    managedBooking({
      ...base,
      id: "33333333-3333-4333-8333-333333333333",
      title: "Wat Arun",
      category: "activity",
      start_date: "2026-12-28",
      end_date: "2026-12-28",
      local_time: "09:30",
      end_local_time: "10:30",
      price: 12,
      payment_status: "paid",
      segment_id: "22222222-2222-4222-8222-222222222230",
    }),
  ] as ManagedBooking[];
}
export function ideas(trip: Trip): ItineraryIdea[] {
  return [
    [
      "Wat Arun",
      "Temple visit",
      "2026-12-29",
      "22222222-2222-4222-8222-222222222220",
    ],
    [
      "Talat Noi",
      "Explore the neighborhood",
      "2026-12-29",
      "22222222-2222-4222-8222-222222222220",
    ],
    [
      "Coffee near your stay",
      "15–30 min",
      "2026-12-30",
      "22222222-2222-4222-8222-222222222221",
    ],
    [
      "A short walk nearby",
      "20–30 min",
      "2026-12-30",
      "22222222-2222-4222-8222-222222222221",
    ],
  ].map(([title, note, day, destination_id], i) => ({
    id: `55555555-5555-4555-8555-55555555555${i}`,
    trip_id: trip.id,
    title,
    note,
    category: "Sightseeing",
    source: "ai",
    dismissed: false,
    accepted_segment_id: null,
    context: { day, destination_id },
  })) as ItineraryIdea[];
}
export function prep(trip: Trip): PrepSnapshot {
  const state = emptyPersonalPrep();
  state.initialized = true;
  const names: Record<string, string[]> = {
    Clothes: ["T-shirts", "Underwear", "Socks"],
    Toiletries: ["Toothbrush", "Toothpaste", "Deodorant"],
    Accessories: ["Sunglasses"],
    Electronics: ["Charger", "Travel adapter"],
    Health: [],
    "Travel essentials": ["Passport"],
  };
  let i = 0;
  state.items = Object.entries(names).flatMap(([category, items]) =>
    items.map((title) => ({
      id: `66666666-6666-4666-8666-${String(i++).padStart(12, "0")}`,
      title,
      category,
      packed: false,
    })),
  );
  const rule = smartPrep(trip, segments(trip), bookings(trip), []).find(
    (s) => s.key === "passport",
  );
  if (rule)
    state.decisions = [
      { key: rule.key, evidence: rule.evidence, status: "completed" },
    ];
  return { revision: 0, state };
}
