// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { DayTodos, TonightStay } from "../components/day-todos";
import { dayTodos, itineraryDay, tonightStay } from "../lib/itinerary-day";
import {
  overviewBooking,
  overviewSegment,
  overviewTrip as trip,
} from "./fixtures/trip-overview";

afterEach(cleanup);

const stay = (id: string, title: string, start: string, end: string) =>
  overviewBooking({ id, title, start_date: start, end_date: end });

it("shows the stay covering each night, checked in that day or earlier", () => {
  const bookings = [
    stay("a", "Casa Vimaya", "2027-05-01", "2027-05-04"),
    stay("b", "Harbour Inn", "2027-05-04", "2027-05-10"),
  ];
  expect(tonightStay(trip, bookings, "2027-05-01").stays[0].title).toBe(
    "Casa Vimaya",
  );
  expect(tonightStay(trip, bookings, "2027-05-03").stays[0].title).toBe(
    "Casa Vimaya",
  );
  // Check-out day: the night belongs to the next stay.
  expect(
    tonightStay(trip, bookings, "2027-05-04").stays.map((s) => s.title),
  ).toEqual(["Harbour Inn"]);
});

it("flags uncovered nights but not the last trip day, and ignores cancelled or other bookings", () => {
  const bookings = [
    stay("a", "Cancelled", "2027-05-01", "2027-05-05"),
    overviewBooking({ id: "f", category: "flight", end_date: "2027-05-05" }),
  ];
  bookings[0].reservation_status = "cancelled";
  expect(tonightStay(trip, bookings, "2027-05-02")).toEqual({
    stays: [],
    needed: true,
  });
  expect(tonightStay(trip, [], trip.end_date)).toEqual({
    stays: [],
    needed: false,
  });
});

it("lists untimed plans for exactly that day as to-dos, leaving timed, linked and idea plans in the schedule", () => {
  const todo = (part: Parameters<typeof overviewSegment>[0]) =>
    overviewSegment({
      kind: "activity",
      start_date: "2027-05-02",
      end_date: "2027-05-02",
      ...part,
    });
  const segments = [
    todo({ id: "b", title: "Buy museum tickets", position: 2 }),
    todo({ id: "a", title: "Call the hotel", position: 1, kind: "note" }),
    todo({ id: "t", title: "Dinner", local_time: "19:00" }),
    todo({ id: "i", title: "Maybe kayak", status: "idea" }),
    todo({ id: "l", title: "Linked tour" }),
    todo({
      id: "o",
      title: "Other day",
      start_date: "2027-05-03",
      end_date: "2027-05-03",
    }),
    {
      ...todo({ id: "d", title: "Pack day bag", position: 3 }),
      completed_at: "2027-05-02T08:00:00Z",
    },
  ];
  const bookings = [
    overviewBooking({ id: "x", segment_id: "l", category: "activity" }),
  ];
  expect(
    dayTodos(segments, bookings, "2027-05-02").map((t) => [t.title, t.done]),
  ).toEqual([
    ["Call the hotel", false],
    ["Buy museum tickets", false],
    ["Pack day bag", true],
  ]);
  const data = itineraryDay(trip, segments, bookings, "2027-05-02");
  expect(data.todos).toHaveLength(3);
  expect(data.tonight.needed).toBe(true);
});

it("adds a to-do on Enter, keeps typing focus, and restores the text when saving fails", async () => {
  const onAdd = vi
    .fn<(id: string, title: string) => Promise<boolean>>()
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  render(
    <DayTodos
      todos={[]}
      day="2027-05-02"
      canAdd
      onAdd={onAdd}
      onToggle={vi.fn()}
      onRemove={vi.fn()}
      onOpen={vi.fn()}
    />,
  );
  const field = screen.getByLabelText("Add a to-do for this day");
  fireEvent.change(field, { target: { value: "  Buy tickets " } });
  fireEvent.submit(field);
  expect(onAdd).toHaveBeenCalledWith(expect.any(String), "Buy tickets");
  expect(screen.getByText("Buy tickets")).toBeTruthy();
  expect((field as HTMLInputElement).value).toBe("");
  expect(document.activeElement).toBe(field);
  fireEvent.change(field, { target: { value: "Call taxi" } });
  fireEvent.submit(field);
  await vi.waitFor(() =>
    expect((field as HTMLInputElement).value).toBe("Call taxi"),
  );
  expect(screen.queryByText("1 left")).toBeTruthy();
});

it("ticks to-dos any day, sends the bumped revision on repeat taps, and rolls back on failure", async () => {
  const todos = [
    { id: "a", title: "Buy tickets", notes: "", done: false, revision: 0 },
  ];
  const onToggle = vi
    .fn()
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  render(
    <DayTodos
      todos={todos}
      day="2099-05-02"
      canAdd
      onAdd={vi.fn()}
      onToggle={onToggle}
      onRemove={vi.fn()}
      onOpen={vi.fn()}
    />,
  );
  const box = screen.getByLabelText("Done: Buy tickets") as HTMLInputElement;
  expect(box.disabled).toBe(false);
  fireEvent.click(box);
  expect(box.checked).toBe(true);
  expect(screen.getByText("All done")).toBeTruthy();
  // A tap while the first save is in flight is ignored.
  fireEvent.click(box);
  expect(onToggle).toHaveBeenCalledTimes(1);
  await act(async () => {});
  fireEvent.click(box);
  await vi.waitFor(() => expect(onToggle).toHaveBeenCalledTimes(2));
  expect(onToggle.mock.calls.map((c) => c[0].revision)).toEqual([0, 1]);
  await act(async () => {});
  expect(box.checked).toBe(false);
  fireEvent.click(box);
  expect(box.checked).toBe(true);
  await act(async () => {});
  expect(onToggle).toHaveBeenCalledTimes(3);
  // A failed save falls back to the server's state.
  await vi.waitFor(() => expect(box.checked).toBe(false));
});

it("names tonight's stay, or offers to add one when the night is uncovered", () => {
  const view = render(
    <TonightStay
      tonight={{
        stays: [{ id: "a", title: "Casa Vimaya", location: "Bali" }],
        needed: true,
      }}
      canEdit
      addHref="/add"
      bookingHref={(id) => "/b/" + id}
    />,
  );
  expect(
    screen.getByText("Casa Vimaya").closest("a")?.getAttribute("href"),
  ).toBe("/b/a");
  view.rerender(
    <TonightStay
      tonight={{ stays: [], needed: true }}
      canEdit
      addHref="/add"
      bookingHref={(id) => id}
    />,
  );
  expect(screen.getByText("No accommodation set")).toBeTruthy();
  expect(screen.getByText("Add a stay").getAttribute("href")).toBe("/add");
  view.rerender(
    <TonightStay
      tonight={{ stays: [], needed: false }}
      canEdit
      addHref="/add"
      bookingHref={(id) => id}
    />,
  );
  expect(screen.queryByText("No accommodation set")).toBeNull();
});

it("opens tonight's stay in place when an editor is available, instead of linking away", () => {
  const onOpen = vi.fn();
  render(
    <TonightStay
      tonight={{
        stays: [{ id: "a", title: "Casa Vimaya", location: "Bali" }],
        needed: true,
      }}
      canEdit
      addHref="/add"
      bookingHref={(id) => "/b/" + id}
      onOpen={onOpen}
    />,
  );
  expect(screen.getByText("Casa Vimaya").closest("a")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Edit Casa Vimaya" }));
  expect(onOpen).toHaveBeenCalledWith("a");
});
