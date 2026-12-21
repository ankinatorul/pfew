// @vitest-environment jsdom
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
const mocks = vi.hoisted(() => {
  const order = vi.fn();
  const members = {
    select: () => members,
    eq: () => members,
    in: async () => ({ data: [], error: null }),
  };
  const db = {
    from: (table: string) =>
      table === "trip_members"
        ? members
        : {
            select: () => ({
              eq: () => ({ order }),
              order,
            }),
          },
  };
  return { access: vi.fn(), order, db };
});
vi.mock("../lib/access", () => ({ access: mocks.access }));
// The root page lists trips through the shared shell loader's own client.
vi.mock("../lib/supabase", () => ({ supabase: async () => mocks.db }));
import Home from "../app/page";

const trip = {
  id: "owned-trip",
  name: "My saved adventure",
  owner_id: "me",
  start_date: "2027-05-01",
  end_date: "2027-05-10",
  timezone: "UTC",
  travelers: 2,
  style: "Comfort",
  currency: "EUR",
  budget: 1000,
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-04-25T12:00:00Z"));
  mocks.order.mockResolvedValue({ data: [trip], error: null });
  mocks.access.mockResolvedValue({
    user: { id: "me", user_metadata: { name: "Anca Traveler" } },
    db: mocks.db,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("keeps the first-time Welcome unchanged, with the signed-in name", async () => {
  mocks.order.mockResolvedValue({ data: [], error: null });
  render(await Home({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText(/Hello, Anca!/)).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Create a trip" })).toHaveLength(
    1,
  );
  expect(screen.getByText(/Your next adventure starts/)).toBeTruthy();
});
it("offers Overview as the server fallback without the retired Home dashboard", async () => {
  render(await Home({ searchParams: Promise.resolve({}) }));
  expect(
    screen.getByRole("link", { name: "Open Overview" }).getAttribute("href"),
  ).toBe("/trips/owned-trip?view=hub");
  expect(screen.queryByText(/Hello,/)).toBeNull();
  expect(screen.queryByText(/days to go/)).toBeNull();
  expect(screen.queryByText("Other trips")).toBeNull();
});
it("preserves accessible bookmarked root selections and ignores foreign IDs", async () => {
  const shared = {
    ...trip,
    id: "shared-trip",
    name: "Our trip",
    owner_id: "other",
  };
  mocks.order.mockResolvedValue({ data: [trip, shared], error: null });
  render(await Home({ searchParams: Promise.resolve({ trip: shared.id }) }));
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "/trips/shared-trip?view=hub",
  );
  cleanup();
  render(
    await Home({ searchParams: Promise.resolve({ trip: "foreign-trip" }) }),
  );
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "/trips/owned-trip?view=hub",
  );
});
it("opens completed and undated trips through Overview too", async () => {
  for (const dates of [
    { start_date: "2026-05-01", end_date: "2026-05-10" },
    { start_date: null },
  ]) {
    mocks.order.mockResolvedValue({
      data: [{ ...trip, ...dates }],
      error: null,
    });
    render(await Home({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "/trips/owned-trip?view=hub",
    );
    expect(screen.queryByText(/Past trip|Dates not set|days to go/)).toBeNull();
    cleanup();
  }
});
it("never resolves a private draft from a root bookmark", async () => {
  mocks.order.mockResolvedValue({
    data: [{ ...trip, creation_state: "draft" }],
    error: null,
  });
  render(await Home({ searchParams: Promise.resolve({ trip: trip.id }) }));
  expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Open Overview" })).toBeNull();
});
