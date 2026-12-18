// @vitest-environment jsdom
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  toggle: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
  decide: vi.fn<(form: FormData) => Promise<void>>(async () => {}),
}));
vi.mock("../components/share-trip", () => ({
  ShareTrip: () => <button>Share</button>,
}));
vi.mock("../lib/access", () => ({ access: mocks.access }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));
vi.mock("../app/essentials-actions", () => ({
  toggleEssential: mocks.toggle,
  saveEssential: vi.fn(),
  deleteEssential: vi.fn(),
}));
vi.mock("../app/intelligence-actions", () => ({ decideFinding: mocks.decide }));
import { emptyPersonalPrep } from "../lib/personal-prep";
import { TripDashboard } from "../components/trip-overview";
import {
  duringNow,
  duringTrip,
  duringSegments,
  duringBooking,
} from "./fixtures/during-trip";
import {
  completedNow,
  completedTrip,
  completedSegments,
  completedData,
} from "./fixtures/completed-trip";
import {
  overviewTrip as trip,
  overviewNow as now,
  overviewSegment,
  overviewTask,
  overviewBooking,
} from "./fixtures/trip-overview";

let tables: Record<string, unknown[]>;
let failed: Set<string>;
let reads: [string, string, unknown][];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  failed = new Set();
  reads = [];
  tables = {
    personal_trip_prep: [{ revision: 0, state: emptyPersonalPrep() }],
    bookings: [overviewBooking()],
    prep_tasks: [overviewTask()],
    packing_lists: [],
    packing_items: [],
    booking_attachments: [],
    budget_allocations: [],
    expenses: [],
    budget_settings: [],
    trip_check_findings: [],
    finding_decisions: [],
  };
  mocks.access.mockResolvedValue({
    user: { id: "current-uploader" },
    db: {
      from: (table: string) => {
        const query = {
          select: (fields: string) => {
            reads.push([table, "select", fields]);
            return query;
          },
          eq: (key: string, value: unknown) => {
            reads.push([table, key, value]);
            return query;
          },
          maybeSingle: async () => ({
            data: tables[table]?.[0] || null,
            error: failed.has(table) ? { code: "FAILED_READ" } : null,
          }),
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve({
              data: tables[table] || [],
              error: failed.has(table) ? { code: "FAILED_READ" } : null,
            }).then(resolve),
        };
        return query;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("shows compact upcoming preparation and real next bookings without duplicate summary cards", async () => {
  render(
    await TripDashboard({
      trip,
      segments: [overviewSegment()],
      role: "editor",
      day: "2027-05-03",
    }),
  );
  expect(screen.getByRole("heading", { name: "Before you go" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Up next" })).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: /Review my saved insurance cover/ })
      .getAttribute("href"),
  ).toContain("view=prep&group=shared");
  expect(
    screen
      .getByRole("link", { name: /My saved accommodation/ })
      .getAttribute("href"),
  ).toContain("view=bookings&edit=");
  expect(screen.getAllByText(/days to go/)).toHaveLength(1);
  expect(screen.queryByRole("region", { name: "Trip modules" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Mark done" })).toBeNull();
  expect(mocks.toggle).not.toHaveBeenCalled();
});
it("loads only the current user's private prep and avoids document counters or file metadata on upcoming Overview", async () => {
  render(await TripDashboard({ trip, segments: [], role: "owner" }));
  expect(reads).toContainEqual([
    "personal_trip_prep",
    "user_id",
    "current-uploader",
  ]);
  expect(reads.some((r) => r[0] === "booking_attachments")).toBe(false);
  expect(
    reads.filter((r) => r[1] === "trip_id").every((r) => r[2] === trip.id),
  ).toBe(true);
  expect(screen.queryByText(/private file|incomplete upload/)).toBeNull();
});
it("prioritizes actual due reminders without creating tasks or Trip Check mutations", async () => {
  tables.prep_tasks = [overviewTask({ due_date: "2027-04-24" })];
  render(await TripDashboard({ trip, segments: [], role: "owner" }));
  const due = screen.getByRole("region", { name: "Due for your attention" });
  expect(within(due).getByText("Overdue · 2027-04-24")).toBeTruthy();
  expect(
    screen.getAllByRole("link", { name: /Review my saved insurance cover/ }),
  ).toHaveLength(1);
  expect(mocks.toggle).not.toHaveBeenCalled();
  expect(mocks.decide).not.toHaveBeenCalled();
});
it("retains view-only trip access while explaining that personal prep belongs to the viewer", async () => {
  render(await TripDashboard({ trip, segments: [], role: "viewer" }));
  expect(screen.getByRole("status").textContent).toContain("view-only");
  expect(screen.queryByRole("button", { name: "Mark done" })).toBeNull();
  expect(screen.getByRole("link", { name: "Open Prep" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
});
it("keeps full Overview context but delegates actions to sharing and removes duplicate primary pills", async () => {
  render(
    await TripDashboard({
      trip,
      segments: [],
      role: "owner",
      day: "2027-05-03",
    }),
  );
  expect(screen.getByRole("heading", { name: trip.name })).toBeTruthy();
  expect(
    screen.queryByRole("navigation", { name: "Trip overview sections" }),
  ).toBeNull();
  expect(screen.queryByRole("link", { name: "My Trips" })).toBeNull();
});
it("does not offer owner-only trip editing to an editor", async () => {
  render(await TripDashboard({ trip, segments: [], role: "editor" }));
  expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Trip actions/ })).toBeNull();
});
it("shows unavailable states on failed reads without inferring missing reservations", async () => {
  failed.add("bookings");
  failed.add("personal_trip_prep");
  render(await TripDashboard({ trip, segments: [], role: "owner" }));
  expect(
    screen.getByText("Saved reservations couldn’t be loaded."),
  ).toBeTruthy();
  expect(screen.queryByText("Check your stay plans")).toBeNull();
  expect(screen.queryByText("No upcoming reservations saved yet.")).toBeNull();
});
it("renders unknown dates safely without fabricated statistics", async () => {
  const { container } = render(
    await TripDashboard({
      trip: { ...trip, start_date: "", end_date: "", travelers: 0 },
      segments: [],
      role: "owner",
    }),
  );
  expect(screen.getAllByText("Travel dates not saved").length).toBeGreaterThan(
    0,
  );
  expect(screen.queryByText(/days to go/)).toBeNull();
  expect(container.textContent).not.toMatch(/NaN|Invalid Date/);
  expect(screen.getByText("Not specified")).toBeTruthy();
});
it("shows the complete active day without duplicate summary cards or preparation mutations", async () => {
  vi.setSystemTime(duringNow);
  tables.bookings = [duringBooking()];
  render(
    await TripDashboard({
      trip: duringTrip,
      segments: duringSegments,
      role: "owner",
    }),
  );
  expect(screen.getByRole("heading", { name: "Today’s plan" })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Trip modules" })).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "What’s left to do" }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Mark done" })).toBeNull();
  expect(screen.getByText("Planned activity")).toBeTruthy();
  expect(screen.getByText("Booking · status unknown")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "My saved afternoon booking" })
      .getAttribute("href"),
  ).toBe(
    `/trips/${trip.id}?view=bookings&day=2027-05-03&edit=${duringBooking().id}`,
  );
  expect(
    screen
      .getByRole("link", { name: "View full itinerary" })
      .getAttribute("href"),
  ).toBe(`/trips/${trip.id}?view=itinerary&day=2027-05-03`);
  expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
  expect(mocks.toggle).not.toHaveBeenCalled();
  expect(mocks.decide).not.toHaveBeenCalled();
  expect(
    reads
      .filter((read) => read[1] === "trip_id")
      .every((read) => read[2] === trip.id),
  ).toBe(true);
  expect(reads).toContainEqual([
    "personal_trip_prep",
    "user_id",
    "current-uploader",
  ]);
});
it("keeps empty traveling days honest and viewers limited to read-only actions", async () => {
  vi.setSystemTime(duringNow);
  tables.bookings = [];
  render(
    await TripDashboard({ trip: duringTrip, segments: [], role: "viewer" }),
  );
  expect(
    screen.getByText("Nothing planned for today. Your day is yours."),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: /Open full map/ })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Add an activity" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^Dismiss|Mark done/ }),
  ).toBeNull();
});
it("does not present a failed booking read as a completely free day", async () => {
  vi.setSystemTime(duringNow);
  failed.add("bookings");
  render(
    await TripDashboard({ trip: duringTrip, segments: [], role: "owner" }),
  );
  expect(
    screen.queryByText("Nothing planned for today. Your day is yours."),
  ).toBeNull();
  expect(screen.getByText(/Bookings could not be loaded/)).toBeTruthy();
});
it("uses the existing scoped loader for the recap and historical cards with no preparation controls", async () => {
  vi.setSystemTime(completedNow);
  const data = completedData();
  tables.bookings = data.bookings!;
  tables.budget_allocations = data.allocations!;
  tables.expenses = data.expenses!;
  render(
    await TripDashboard({
      trip: completedTrip,
      segments: completedSegments,
      role: "owner",
      day: "2027-05-03",
    }),
  );
  expect(
    screen.getByRole("heading", { name: "Another adventure in the books." }),
  ).toBeTruthy();
  expect(screen.getByText("Completed trip")).toBeTruthy();
  for (const name of [
    "What’s left to do",
    "Today’s plan",
    "A little inspiration for today",
  ])
    expect(screen.queryByRole("heading", { name })).toBeNull();
  expect(
    screen.queryByText(/days to go|Traveling now|Review preparation/),
  ).toBeNull();
  expect(
    screen.queryByRole("button", {
      name: /Mark done|Dismiss suggestion|Trip actions/,
    }),
  ).toBeNull();
  const cards = within(
    screen.getByRole("region", { name: "Trip modules" }),
  ).getAllByRole("link");
  expect(cards.map((link) => link.querySelector("h3")?.textContent)).toEqual([
    "Itinerary",
    "Bookings",
    "Documents",
    "Budget",
    "Packing",
  ]);
  expect(cards[1].textContent).toContain("0 user-confirmed");
  expect(cards[3].textContent).toContain("Target EUR");
  expect(cards[3].textContent).toContain("Planned EUR");
  expect(cards[3].textContent).toContain("Recorded: EUR 75.00");
  expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "View itinerary" }).getAttribute("href"),
  ).toBe(`/trips/${trip.id}?view=itinerary&day=2027-05-03`);
  expect(
    reads
      .filter((read) => read[1] === "trip_id")
      .every((read) => read[2] === trip.id),
  ).toBe(true);
  expect(reads).toContainEqual([
    "booking_attachments",
    "owner_id",
    "current-uploader",
  ]);
  expect(mocks.toggle).not.toHaveBeenCalled();
  expect(mocks.decide).not.toHaveBeenCalled();
});
it.each(["editor", "viewer"] as const)(
  "keeps completed-trip summaries accessible to %s without gaining owner settings",
  async (role) => {
    vi.setSystemTime(completedNow);
    tables.bookings = [];
    tables.prep_tasks = [];
    render(await TripDashboard({ trip: completedTrip, segments: [], role }));
    expect(screen.getByText("No itinerary entries saved")).toBeTruthy();
    expect(screen.getByText("No bookings saved")).toBeTruthy();
    expect(screen.getByText("No private uploads")).toBeTruthy();
    expect(screen.getByText("No budget records saved")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Edit trip" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Mark done|Delete|Dismiss/ }),
    ).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Trip modules" })).getAllByRole(
        "link",
      ),
    ).toHaveLength(5);
  },
);
