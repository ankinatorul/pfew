import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { Children, isValidElement, type ReactNode } from "react";
const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  role: vi.fn(),
  dashboard: vi.fn(() => null),
}));
vi.mock("../lib/access", () => ({ access: mocks.access }));
vi.mock("../lib/trip-role", () => ({ tripRole: mocks.role }));
vi.mock("../components/trip-overview", () => ({
  TripDashboard: mocks.dashboard,
}));
import Hub from "../app/trips/[id]/page";
import { TripEdit } from "../components/trip-edit";
import { SegmentForm } from "../components/forms";
import {
  overviewTrip as trip,
  overviewNow as now,
  overviewSegment,
} from "./fixtures/trip-overview";
let current: typeof trip | null;
let reads: string[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  current = trip;
  reads = [];
  mocks.role.mockResolvedValue("owner");
  mocks.access.mockResolvedValue({
    user: { id: "owner" },
    db: {
      rpc: async () => ({ data: 1, error: null }),
      from: (table: string) => {
        reads.push(table);
        const query = {
          select: () => query,
          eq: () => query,
          order: () => query,
          maybeSingle: async () => ({
            data: table === "trips" ? current : { layout: [] },
            error: null,
          }),
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: [overviewSegment()], error: null }).then(
              resolve,
            ),
        };
        return query;
      },
    },
  });
});
it("keeps old section bookmarks safe and preserves booking IDs and day context", async () => {
  for (const [query, target] of [
    [
      { view: "import", edit: "new", day: "2027-05-03" },
      "view=bookings&day=2027-05-03&edit=new",
    ],
    [
      { view: "import", edit: "saved-booking" },
      "view=bookings&edit=saved-booking",
    ],
    [{ view: "customize", day: "2027-05-03" }, "view=hub&day=2027-05-03"],
    [
      { view: "prep", group: "reminders", edit: "task" },
      "view=prep&edit=task&group=shared",
    ],
    [{ view: "reminders" }, "view=prep&group=shared"],
    [
      { view: "packing", edit: "item", day: "2027-05-03" },
      "view=packing&group=shared&edit=item&day=2027-05-03",
    ],
    [{ view: "retired-section" }, "view=hub"],
  ] as [Record<string, string>, string][]) {
    await expect(route(query)).rejects.toMatchObject({
      digest: expect.stringContaining(`;/trips/${trip.id}?${target};`),
    });
  }
});
it("no longer reads obsolete hub preferences for any current page", async () => {
  for (const view of [
    "hub",
    "prep",
    "packing",
    "itinerary",
    "bookings",
    "budget",
    "documents",
    "people",
    "research",
    "offline",
    "check",
    "places",
    "transport",
  ])
    await route({ view });
  expect(reads).not.toContain("trip_hub_preferences");
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});
const route = (query: Record<string, string> = {}) =>
  Hub({
    params: Promise.resolve({ id: trip.id }),
    searchParams: Promise.resolve(query),
  });
it("opens the new upcoming overview using the existing authorized trip and role", async () => {
  mocks.role.mockResolvedValue("viewer");
  const page = await route({ day: "2027-05-03" });
  expect(page.type).toBe(mocks.dashboard);
  expect(page.props).toMatchObject({ trip, role: "viewer", day: "2027-05-03" });
});
it("routes ongoing and completed trips through the shared overview", async () => {
  vi.setSystemTime(new Date("2027-05-02"));
  expect((await route()).type).toBe(mocks.dashboard);
  vi.setSystemTime(new Date("2027-06-01"));
  expect((await route()).type).toBe(mocks.dashboard);
});
it("keeps existing shared-task edit deep links on the shared checklist while personal tabs use the new workspace", async () => {
  const { Preparation } = await import("../components/preparation");
  expect((await route({ view: "prep" })).type).toBe(Preparation);
  expect((await route({ view: "packing" })).props.tab).toBe("packing");
  await expect(route({ view: "prep", edit: "saved-task" })).rejects.toThrow(
    "NEXT_REDIRECT",
  );
  expect(
    (await route({ view: "prep", group: "shared", edit: "saved-task" })).type,
  ).not.toBe(Preparation);
});
it("does not replace underlying itinerary, booking, packing, or budget sections", async () => {
  for (const view of [
    "itinerary",
    "bookings",
    "packing",
    "budget",
    "documents",
  ])
    expect((await route({ view })).type).not.toBe(mocks.dashboard);
});
it("keeps inaccessible trips behind the existing not-found boundary", async () => {
  current = null;
  await expect(route()).rejects.toThrow();
  expect(mocks.dashboard).not.toHaveBeenCalled();
});
it("redirects an owned draft to creation before loading dashboard permissions", async () => {
  current = { ...trip, owner_id: "owner", creation_state: "draft" };
  await expect(route()).rejects.toThrow("NEXT_REDIRECT");
  expect(mocks.role).not.toHaveBeenCalled();
});
it("never renders a foreign private draft even if a stale read returned it", async () => {
  current = { ...trip, owner_id: "someone-else", creation_state: "draft" };
  await expect(route()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  expect(mocks.role).not.toHaveBeenCalled();
});
it("reuses the existing owner settings route for trip editing", async () => {
  const page = await route({ view: "settings", day: "2027-05-03" });
  expect(page.type).toBe(TripEdit);
  expect(page.props).toMatchObject({ trip, day: "2027-05-03" });
});
it("permits editor details through the reviewed capability without exposing owner deletion", async () => {
  mocks.role.mockResolvedValue("editor");
  const page = await route({ view: "settings" });
  expect(page.type).toBe(TripEdit);
  expect(page.props.canDelete).toBe(false);
  mocks.role.mockResolvedValue("viewer");
  await expect(route({ view: "settings" })).rejects.toThrow();
});
it("handles missing/open-ended dates without falling into the legacy completed-trip hub", async () => {
  vi.setSystemTime(new Date("2027-05-03"));
  for (const change of [
    { start_date: "" },
    { end_date: "" },
    { timezone: "Invalid/Zone" },
  ]) {
    current = { ...trip, ...change };
    expect((await route()).type).toBe(mocks.dashboard);
  }
});
it("preserves owner trip settings and editor itinerary editing after the trip end date", async () => {
  vi.setSystemTime(new Date("2027-06-01"));
  expect((await route({ view: "settings" })).type).toBe(TripEdit);
  mocks.role.mockResolvedValue("editor");
  await expect(
    route({ view: "add", edit: overviewSegment().id }),
  ).rejects.toThrow("NEXT_REDIRECT");
  const page = await route({ view: "add", kind: "activity" });
  function findForm(node: ReactNode): boolean {
    if (!isValidElement<{ children?: ReactNode }>(node)) return false;
    return (
      node.type === SegmentForm ||
      Children.toArray(node.props.children).some(findForm)
    );
  }
  expect(findForm(page)).toBe(true);
});

it("consolidates destinations and Stays through their shared interfaces for authorized roles", async () => {
  const { Destinations } = await import("../components/destinations");
  const { BookingBudget } = await import("../components/booking-budget");
  for (const role of ["owner", "editor", "viewer"]) {
    mocks.role.mockResolvedValue(role);
    const page = await route({ view: "destinations" });
    expect(page.type).toBe(Destinations);
    expect(page.props.canEdit).toBe(role !== "viewer");
  }
  const stays = await route({ view: "stays" });
  const children = Children.toArray(stays.props.children);
  expect(isValidElement(children[0]) && children[0].type).toBe(BookingBudget);
  if (isValidElement<{ initialCategory: string; view: string }>(children[0]))
    expect(children[0].props).toMatchObject({
      view: "bookings",
      initialCategory: "accommodation",
    });
});

it("routes normal bookings, direct creation and saved-booking links to the same server component for owners and Editors", async () => {
  const { BookingBudget } = await import("../components/booking-budget");
  for (const role of ["owner", "editor"]) {
    mocks.role.mockResolvedValue(role);
    for (const edit of ["new", "33333333-3333-4333-8333-333333333333"]) {
      const page = await route({ view: "bookings", edit });
      const child = page.props.children;
      expect(child.type).toBe(BookingBudget);
      expect(child.props).toMatchObject({
        view: "bookings",
        canEdit: true,
        edit,
      });
    }
  }
});
