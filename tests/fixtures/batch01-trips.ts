import { overviewTrip } from "./trip-overview";
export const batch01Trips = [
  {
    ...overviewTrip,
    id: "upcoming",
    name: "Upcoming trip with a long saved name that wraps safely",
    start_date: "2026-12-10",
    end_date: "2026-12-12",
    shared: false,
    lifecycle: "upcoming" as const,
  },
  {
    ...overviewTrip,
    id: "active",
    name: "Active trip",
    start_date: "2026-12-01",
    end_date: "2026-12-06",
    shared: false,
    lifecycle: "traveling" as const,
  },
  {
    ...overviewTrip,
    id: "past",
    name: "Past trip",
    start_date: "2026-11-01",
    end_date: "2026-11-06",
    shared: true,
    lifecycle: "past" as const,
  },
];
