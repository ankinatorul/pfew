// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { TripBasicsForm, suggestedTripName } from "../components/trip-basics";
import type { ResolvedLocation } from "../lib/location-types";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const place = (city: string, country: string): ResolvedLocation => ({
  id: `osm:${city}`,
  label: `${city}, ${country}`,
  city,
  country,
  latitude: 13.75,
  longitude: 100.5,
  timezone: "Asia/Bangkok",
  source: "city-timezones",
});
const row = (
  location: ResolvedLocation | null,
  query = location?.label || "",
) => ({
  key: crypto.randomUUID(),
  query,
  location,
});

it("suggests a name from the chosen destinations", () => {
  expect(suggestedTripName([row(null, "Bang")])).toBe("");
  expect(suggestedTripName([row(place("Lisbon", "Portugal"))])).toBe(
    "Trip to Lisbon",
  );
  expect(
    suggestedTripName([
      row(place("Bangkok", "Thailand")),
      row(place("Chiang Mai", "Thailand")),
    ]),
  ).toBe("Bangkok & Chiang Mai");
  expect(
    suggestedTripName([
      row(place("Rome", "Italy")),
      row(place("Florence", "Italy")),
      row(place("Rome", "Italy")),
      row(place("Venice", "Italy")),
    ]),
  ).toBe("Rome, Florence & more");
});

it("asks where, when and an optional name on one screen", async () => {
  const save = vi.fn();
  render(
    <TripBasicsForm
      userId="u1"
      id="33333333-3333-4333-8333-333333333333"
      ready
      save={save}
      onSaved={() => {}}
    />,
  );
  expect(screen.getByRole("heading", { name: "Plan a new trip" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Where to?" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "When?" })).toBeTruthy();
  expect(screen.getByLabelText(/Trip name/)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: /Remove destination/ }),
  ).toBeNull();
  fireEvent.change(screen.getByLabelText("Start date"), {
    target: { value: "2027-02-10" },
  });
  fireEvent.change(screen.getByLabelText("End date"), {
    target: { value: "2027-02-24" },
  });
  expect(screen.getByText("14 nights")).toBeTruthy();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  });
  expect(screen.getByRole("alert").textContent).toBe(
    "Choose where you’re going.",
  );
  expect(save).not.toHaveBeenCalled();
});

it("clears an end date that the new start date moves past", () => {
  render(
    <TripBasicsForm
      userId="u1"
      id="44444444-4444-4444-8444-444444444444"
      ready
      save={vi.fn()}
      onSaved={() => {}}
    />,
  );
  const start = screen.getByLabelText("Start date") as HTMLInputElement,
    end = screen.getByLabelText("End date") as HTMLInputElement;
  fireEvent.change(start, { target: { value: "2027-02-10" } });
  fireEvent.change(end, { target: { value: "2027-02-12" } });
  fireEvent.change(start, { target: { value: "2027-02-20" } });
  expect(end.value).toBe("");
});
