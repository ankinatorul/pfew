import { it, expect } from "vitest";
import { duringTripPlan } from "../lib/during-trip";
import { activeInspiration } from "../lib/active-inspiration";
import {
  batch03Trip as trip,
  batch03State,
  batch03Now,
  batch03Destination as dest,
  batch03Activities,
  batch03Ideas,
  batch03Commitment,
} from "./fixtures/batch03-data";
it("keeps the entire day after times pass, preserves untimed order and distinguishes flexible activities", () => {
  const s = batch03State("planned");
  const plan = duringTripPlan(
    trip,
    s.segments,
    s.bookings,
    new Date("2027-05-03T20:00:00Z"),
  );
  expect(plan.items.map((i) => i.title)).toEqual([
    "Walk along the river",
    "Saved afternoon reservation",
    "An afternoon neighborhood walk",
    "Find a spot for lunch",
  ]);
  expect(plan.items[0].event).toBe("activity");
  expect(plan.items[3].time).toBe("Time not set");
  expect(plan.items).not.toEqual(
    expect.arrayContaining([expect.objectContaining({ status: "overdue" })]),
  );
});
it("shows check-out, transport and check-in with actual saved zones and no linked duplicates", () => {
  const s = batch03State("transition");
  const plan = duringTripPlan(
    trip,
    s.segments,
    s.bookings,
    new Date(batch03Now),
  );
  expect(plan.transition).toBe("Paris → Lyon");
  expect(plan.destination).toBeNull();
  expect(plan.items.map((i) => i.event)).toEqual([
    "check-out",
    "transport",
    "check-in",
    "activity",
  ]);
  expect(plan.items.map((i) => i.time)).toEqual([
    "11:00",
    "14:30",
    "16:30",
    "Time not set",
  ]);
  const missing = duringTripPlan(
    trip,
    s.segments,
    (s.bookings || []).map((b) => ({
      ...b,
      local_time: "",
      end_local_time: "",
    })),
    new Date(batch03Now),
  );
  expect(
    missing.items.filter((i) => i.source === "booking").map((i) => i.time),
  ).toEqual(["Time not set", "Time not set"]);
  const train = s.segments.find((item) => item.kind === "transport")!;
  const linked = {
    ...batch03Commitment,
    title: "Linked train booking",
    category: "ground transport" as const,
    segment_id: train.id,
    local_time: train.local_time,
    end_local_time: train.arrival_time,
  };
  const withLinked = duringTripPlan(
    trip,
    s.segments,
    [...(s.bookings || []), linked],
    new Date(batch03Now),
  );
  expect(withLinked.items).toHaveLength(plan.items.length);
  expect(withLinked.items.filter((item) => item.id === train.id)).toEqual([]);
  expect(withLinked.items.filter((item) => item.id === linked.id)).toHaveLength(
    1,
  );
});
it("uses neutral context for genuinely overlapping destinations and recomputes local days including date edits", () => {
  const plan = duringTripPlan(
    trip,
    [
      dest,
      { ...dest, id: "other", title: "Another stop", location_id: "another" },
    ],
    [],
    new Date(batch03Now),
  );
  expect(plan.destination).toBeNull();
  expect(plan.transition).toBeNull();
  expect(
    duringTripPlan(
      trip,
      [{ ...dest, start_date: "2027-02-30" }],
      [],
      new Date(batch03Now),
    ).destination,
  ).toBeNull();
  const tokyo = { ...dest, timezone: "Asia/Tokyo", title: "Tokyo" };
  expect(
    duringTripPlan(trip, [tokyo], [], new Date("2027-05-03T15:01:00Z")),
  ).toMatchObject({ day: "2027-05-04", destination: "Tokyo", dayNumber: 4 });
  expect(
    duringTripPlan(
      trip,
      [{ ...tokyo, start_date: "2027-05-05" }],
      [],
      new Date(batch03Now),
    ).destination,
  ).toBeNull();
});
it("only reuses saved, destination/day matched non-mock suggestions and never mutates or regenerates sources", () => {
  const plan = duringTripPlan(trip, [dest], [], new Date(batch03Now));
  const other = batch03Ideas[0];
  const ideas = [
    ...batch03Ideas,
    { ...other, id: "mock", source: "mock" as const },
    { ...other, id: "old", context: { ...other.context, day: "2027-05-02" } },
    { ...other, id: "dismissed", dismissed: true },
    {
      ...other,
      id: "wrong",
      context: { ...other.context, destination_id: "other" },
    },
  ];
  const before = structuredClone(ideas);
  expect(activeInspiration(plan, [], ideas).map((i) => i.id)).toEqual(
    batch03Ideas.map((i) => i.id),
  );
  expect(
    activeInspiration(plan, [], JSON.parse(JSON.stringify(ideas))),
  ).toEqual(activeInspiration(plan, [], ideas));
  expect(ideas).toEqual(before);
  const categorizedIdea = {
    ...batch03Activities[0],
    status: "idea",
    activity_category: "Food & Drink",
  };
  expect(
    activeInspiration(plan, [categorizedIdea], [])[0].command,
  ).toMatchObject({ input: { category: "Food & Drink" } });
  const withCommitment = duringTripPlan(
    trip,
    [dest],
    [batch03Commitment],
    new Date(batch03Now),
  );
  expect(
    activeInspiration(
      withCommitment,
      [],
      [{ ...batch03Ideas[0], title: batch03Commitment.title }],
    ),
  ).toEqual([]);
  const savedLocationTrip = {
    ...trip,
    draft_data: {
      destinations: [
        {
          id: "geo:FR:saved",
          label: "Paris",
          country: "France",
          timezone: "Europe/Paris",
          start_date: trip.start_date,
          end_date: trip.end_date,
        },
      ],
    },
  };
  const savedLocationPlan = duringTripPlan(
    savedLocationTrip,
    [],
    [],
    new Date(batch03Now),
  );
  expect(savedLocationPlan.destinationId).toBe("geo:FR:saved");
  const cachedForSavedLocation = {
    ...batch03Ideas[0],
    context: { day: savedLocationPlan.day, destination_id: "geo:FR:saved" },
  };
  expect(
    activeInspiration(savedLocationPlan, [], [cachedForSavedLocation])[0]
      .command,
  ).toMatchObject({ destination: "geo:FR:saved" });
  expect(
    activeInspiration({ ...plan, destinationId: null }, [], ideas),
  ).toEqual([]);
  expect(
    activeInspiration(
      plan,
      [{ ...batch03Activities[0], status: "idea" }],
      [],
    ).map((i) => i.command),
  ).toEqual([
    expect.objectContaining({
      op: "save",
      input: expect.objectContaining({
        id: batch03Activities[0].id,
        start: "",
        day: plan.day,
      }),
    }),
  ]);
});
