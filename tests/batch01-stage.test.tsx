// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import { render, screen, act, cleanup } from "@testing-library/react";
import { lifecycle } from "../lib/domain";
import { appNavigation } from "../lib/app-navigation";
import { useTripClock } from "../lib/use-trip-clock";
import { overviewTrip } from "./fixtures/trip-overview";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("uses inclusive trip-local calendar boundaries, including dates on opposite sides of UTC", () => {
  const cases = [
    ["2026-12-09T14:59:59Z", "Asia/Tokyo", "upcoming"],
    ["2026-12-09T15:00:00Z", "Asia/Tokyo", "traveling"],
    ["2026-12-12T14:59:59Z", "Asia/Tokyo", "traveling"],
    ["2026-12-12T15:00:00Z", "Asia/Tokyo", "past"],
    ["2026-12-10T07:59:59Z", "America/Los_Angeles", "upcoming"],
    ["2026-12-10T08:00:00Z", "America/Los_Angeles", "traveling"],
  ];
  for (const [instant, zone, expected] of cases)
    expect(lifecycle("2026-12-10", "2026-12-12", zone, new Date(instant))).toBe(
      expected,
    );
});
it("stage navigation displaces Map/Prep into More, retaining all secondary features and per-trip URLs", () => {
  for (const [day, fourth, displaced] of [
    ["2026-12-09", "prep", "map"],
    ["2026-12-10", "map", "prep"],
    ["2026-12-13", "map", "prep"],
  ]) {
    const t = {
      ...overviewTrip,
      start_date: "2026-12-10",
      end_date: "2026-12-12",
      shared: false,
      lifecycle: "upcoming" as const,
    };
    const nav = appNavigation(
      t,
      `/trips/${t.id}`,
      "bookings",
      null,
      new Date(day + "T12:00:00Z"),
    );
    expect(nav.primary.map((i) => i.key)).toEqual([
      "hub",
      "itinerary",
      "bookings",
      fourth,
    ]);
    expect(nav.more.find(i=>i.key===displaced)?.href).toContain(`/trips/${t.id}?view=${displaced}`);
    expect(nav.more.map(i=>i.label)).toEqual([displaced==="prep"?"Prep & packing":"Map","Share trip","Edit trip","My Trips","Create a trip","Account"]);
    expect(nav.more.some(i=>["documents","budget","people","destinations","stays","transport","offline","add","places"].includes(i.key))).toBe(false);
  }
});
it("clock updates at midnight and resume without remounting an unsaved form or navigating", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T23:59:30Z"));
  function Preview() {
    const stamp = useTripClock();
    return (
      <>
        <output>
          {lifecycle(
            "2026-12-10",
            "2026-12-12",
            "UTC",
            new Date(stamp ?? Date.now()),
          )}
        </output>
        <input aria-label="Unsaved note" defaultValue="Keep my edit" />
      </>
    );
  }
  render(<Preview />);
  await act(async () => {});
  const input = screen.getByLabelText("Unsaved note");
  expect(screen.getByText("upcoming")).toBeTruthy();
  await act(async () => vi.advanceTimersByTime(30000));
  expect(screen.getByText("traveling")).toBeTruthy();
  expect(screen.getByLabelText("Unsaved note")).toBe(input);
  vi.setSystemTime(new Date("2026-12-13T00:01:00Z"));
  act(() => window.dispatchEvent(new Event("focus")));
  expect(screen.getByText("past")).toBeTruthy();
  expect((input as HTMLInputElement).value).toBe("Keep my edit");
});

it("Prep subsections link to the same existing trip-scoped records and packing route", async () => {
  const { PrepNavigation } = await import("../components/prep-navigation");
  render(<PrepNavigation tripId="selected" view="reminders" />);
  expect(
    screen.getByRole("link", { name: "Before you go" }).getAttribute("href"),
  ).toBe("/trips/selected?view=prep");
  expect(
    screen.getByRole("link", { name: "Packing" }).getAttribute("href"),
  ).toBe("/trips/selected?view=packing");
  expect(
    screen
      .getByRole("link", { name: "Before you go" })
      .getAttribute("aria-current"),
  ).toBe("page");
});
