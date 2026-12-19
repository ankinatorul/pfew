import { it, expect } from "vitest";
import {
  activeInspiration,
  transitInspiration,
} from "../lib/active-inspiration";
import { duringTripPlan } from "../lib/during-trip";
import { trips, segments, bookings, ideas, ids } from "./fixtures/v3-data";
it("offers only existing, explicitly scoped transit ideas without changing normal active context", () => {
  const trip = trips.find((t) => t.id === ids.active)!,
    stops = segments(trip),
    saved = ideas(trip),
    plan = duringTripPlan(
      trip,
      stops,
      bookings(trip),
      new Date("2026-12-30T02:00:00Z"),
    );
  expect(plan.transition).toBe("Bangkok → Chiang Mai");
  expect(activeInspiration(plan, stops, saved)).toEqual([]);
  expect(transitInspiration(plan, stops, saved).map((i) => i.title)).toEqual([
    "Coffee near your stay",
    "A short walk nearby",
  ]);
  expect(transitInspiration(plan, stops, saved)[0].command).toMatchObject({
    op: "add-idea",
    day: "2026-12-30",
    destination: "22222222-2222-4222-8222-222222222221",
  });
  expect(saved.every((i) => i.accepted_segment_id === null)).toBe(true);
});
it("excludes wrong days, unknown destinations, accepted, dismissed and duplicate scheduled ideas", () => {
  const trip = trips.find((t) => t.id === ids.active)!,
    stops = segments(trip),
    saved = ideas(trip),
    plan = duringTripPlan(
      trip,
      stops,
      bookings(trip),
      new Date("2026-12-30T02:00:00Z"),
    );
  const seed = saved[2];
  const bad = [
    { ...seed, dismissed: true },
    { ...seed, accepted_segment_id: "saved" },
    { ...seed, context: { day: plan.day, destination_id: "another-trip" } },
    {
      ...seed,
      context: {
        day: "2026-12-31",
        destination_id: seed.context!.destination_id,
      },
    },
  ];
  expect(transitInspiration(plan, stops, bad)).toEqual([]);
  expect(
    transitInspiration({ ...plan, transition: null }, stops, saved),
  ).toEqual([]);
  expect(
    transitInspiration(
      {
        ...plan,
        items: [...plan.items, { ...plan.items[0], title: seed.title }],
      },
      stops,
      [seed],
    ),
  ).toEqual([]);
});
