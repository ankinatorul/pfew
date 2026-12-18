import type { Segment } from "../../lib/domain";
import type { ItineraryIdea } from "../../lib/itinerary";
import {
  overviewTrip,
  overviewSegment,
  overviewBooking,
} from "./trip-overview";
export const batch03Now = "2027-05-03T11:00:00Z";
export const batch03Trip = {
  ...overviewTrip,
  name: "A saved journey through France",
  timezone: "Europe/Paris",
  lifecycle: "traveling" as const,
  shared: false,
};
export const batch03Destination = overviewSegment({
  title: "Paris",
  timezone: "Europe/Paris",
  location_id: "geo:FR:paris",
  latitude: 48.8566,
  longitude: 2.3522,
});
const activity = (input: Partial<Segment>) =>
  overviewSegment({
    id: "66666666-6666-4666-8666-666666666666",
    title: "Walk along the river",
    kind: "activity",
    start_date: "2027-05-03",
    end_date: "2027-05-03",
    timezone: "Europe/Paris",
    destination_id: batch03Destination.id,
    local_time: "09:30",
    position: 0,
    ...input,
  });
export const batch03Activities = [
  activity({}),
  activity({
    id: "77777777-7777-4777-8777-777777777777",
    title: "An afternoon neighborhood walk",
    local_time: "17:00",
    position: 1,
  }),
  activity({
    id: "88888888-8888-4888-8888-888888888888",
    title: "Find a spot for lunch",
    local_time: "",
    position: 2,
  }),
];
export const batch03Stay = overviewBooking({
  title: "My saved Paris stay",
  category: "accommodation",
  start_date: "2027-05-01",
  end_date: "2027-05-06",
  timezone: "Europe/Paris",
  end_timezone: "Europe/Paris",
  latitude: 48.85,
  longitude: 2.34,
});
export const batch03Commitment = overviewBooking({
  id: "99999999-9999-4999-8999-999999999999",
  title: "Saved afternoon reservation",
  category: "activity",
  start_date: "2027-05-03",
  end_date: "2027-05-03",
  timezone: "Europe/Paris",
  local_time: "14:00",
  end_local_time: "15:00",
  end_timezone: "Europe/Paris",
  reservation_status: "confirmed",
});
export const batch03Ideas: ItineraryIdea[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    title: "A walk in a neighborhood you saved",
    note: "An idea previously saved for this destination. Choose a route that suits you.",
    category: "activity",
    source: "ai",
    dismissed: false,
    accepted_segment_id: null,
    context: { day: "2027-05-03", destination_id: batch03Destination.id },
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    title: "A café break",
    note: "Choose a place when you’re ready; opening times haven’t been checked.",
    category: "food",
    source: "ai",
    dismissed: false,
    accepted_segment_id: null,
    context: { day: "2027-05-03", destination_id: batch03Destination.id },
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    title: "A quiet afternoon",
    note: "Keep the afternoon flexible.",
    category: "relaxation",
    source: "ai",
    dismissed: false,
    accepted_segment_id: null,
    context: { day: "2027-05-03", destination_id: batch03Destination.id },
  },
];
export function batch03State(mode: string) {
  if (mode === "transition") {
    const train = overviewSegment({
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      kind: "transport",
      title: "Saved train to Lyon",
      start_date: "2027-05-03",
      end_date: "2027-05-03",
      timezone: "Europe/Paris",
      local_time: "14:30",
      arrival_time: "16:00",
      arrival_timezone: "Europe/Paris",
      origin: "Paris",
      arrival_location: "Lyon",
      transport_mode: "train",
    });
    return {
      segments: [
        { ...batch03Destination, end_date: "2027-05-03" },
        overviewSegment({
          id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
          title: "Lyon",
          start_date: "2027-05-03",
          timezone: "Europe/Paris",
          position: 1,
          location_id: "geo:FR:lyon",
          latitude: 45.764,
          longitude: 4.8357,
        }),
        train,
        batch03Activities[2],
      ],
      bookings: [
        { ...batch03Stay, end_date: "2027-05-03", end_local_time: "11:00" },
        overviewBooking({
          id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          title: "My saved Lyon stay",
          start_date: "2027-05-03",
          timezone: "Europe/Paris",
          local_time: "16:30",
          end_timezone: "Europe/Paris",
          end_local_time: "",
          latitude: 45.76,
          longitude: 4.83,
        }),
      ],
      ideas: [],
    };
  }
  return {
    segments:
      mode === "empty"
        ? []
        : [
            batch03Destination,
            ...(mode === "planned" ? batch03Activities : []),
          ],
    bookings:
      mode === "empty" || mode === "viewer"
        ? []
        : mode === "error"
          ? null
          : [batch03Stay, batch03Commitment],
    ideas: mode === "free" ? batch03Ideas : [],
  };
}
