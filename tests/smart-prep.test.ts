import { it, expect } from "vitest";
import {
  smartPrep,
  visiblePrep,
  prepPreview,
  upcomingBookings,
  type PrepBooking,
} from "../lib/smart-prep";
import {
  applyPersonalPrep,
  emptyPersonalPrep,
  packingExtras,
} from "../lib/personal-prep";
import {
  overviewTrip as trip,
  overviewSegment as segment,
  overviewBooking as booking,
  overviewTask as task,
} from "./fixtures/trip-overview";

const stops = [
  segment({
    id: "first",
    title: "Paris",
    location_id: "geo:FR:first",
    start_date: "2027-05-01",
    end_date: "2027-05-04",
    position: 0,
  }),
  segment({
    id: "second",
    title: "Lyon",
    location_id: "geo:FR:second",
    start_date: "2027-05-04",
    end_date: "2027-05-10",
    position: 1,
  }),
];
const transportSuggestions = (segments = stops, bookings: PrepBooking[] = []) =>
  smartPrep(trip, segments, bookings, []).filter((s) =>
    s.key.startsWith("transport:"),
  );
it("only finds supported dated legs and resolves them through matching saved transport, including bookings", () => {
  const suggestion = transportSuggestions()[0];
  expect(suggestion.detail).toContain("No transport added");
  expect(suggestion.href).toContain("view=add&kind=transport&day=2027-05-04");
  const leg = segment({
    kind: "transport",
    id: "leg",
    location_id: stops[0].location_id,
    arrival_location_id: stops[1].location_id,
    start_date: "2027-05-04",
    end_date: "2027-05-04",
  });
  expect(transportSuggestions([...stops, leg])).toEqual([]);
  expect(
    transportSuggestions(stops, [
      booking({
        category: "ground transport",
        location_id: stops[0].location_id,
        end_location_id: stops[1].location_id,
        start_date: "2027-05-04",
        end_date: "2027-05-04",
      }),
    ]),
  ).toEqual([]);
  expect(
    transportSuggestions(stops, [
      booking({
        category: "ground transport",
        location_id: "another-place",
        end_location_id: stops[1].location_id,
        start_date: "2027-05-04",
        end_date: "2027-05-04",
      }),
    ]),
  ).toHaveLength(1);
  for (const change of [
    { start_date: "" },
    { start_date: "2027-05-03" },
    { start_date: "2027-05-09" },
    { location_id: stops[0].location_id },
  ])
    expect(
      transportSuggestions([stops[0], { ...stops[1], ...change }]),
    ).toEqual([]);
  expect(
    transportSuggestions([
      ...stops,
      segment({
        id: "overlap",
        start_date: "2027-05-03",
        end_date: "2027-05-05",
      }),
    ]),
  ).toEqual([]);
});
it("deduplicates booking payments against saved reminders without creating records or inferring deadlines", () => {
  const paidLater = { ...booking(), payment_due_date: "2027-04-25" };
  const savedReminder = task({
    category: "Payments",
    booking_id: paidLater.id,
    title: "Pay the hotel",
    due_date: paidLater.payment_due_date,
  });
  const rules = smartPrep(trip, [], [paidLater], [savedReminder]);
  const payment = rules.filter((s) => s.source === "payment");
  expect(payment).toHaveLength(1);
  expect(payment[0].href).toContain(`view=bookings&edit=${paidLater.id}`);
  const preview = prepPreview(
    trip.id,
    rules,
    emptyPersonalPrep(),
    [savedReminder],
    "2027-04-25",
  );
  expect(preview.urgent).toHaveLength(1);
  expect(preview.items.filter((i) => i.key === savedReminder.id)).toEqual([]);
  for (const change of [
    { payment_due_date: null },
    { payment_status: "unknown" as const },
    { payment_status: "paid" as const },
    { reservation_status: "cancelled" as const },
  ])
    expect(
      smartPrep(trip, [], [{ ...paidLater, ...change }], []).filter(
        (s) => s.source === "payment",
      ),
    ).toEqual([]);
  expect(
    smartPrep(trip, [], [paidLater], [{ ...savedReminder, done: true }]).filter(
      (s) => s.source === "payment",
    ),
  ).toEqual([]);
});
it("preserves decisions across serialization and revisits a rule only when its relevant evidence changes", () => {
  const rules = smartPrep(trip, stops, [], []),
    s = rules.find((r) => r.key.startsWith("transport:"))!;
  let state = applyPersonalPrep(
    emptyPersonalPrep(),
    {
      op: "decision",
      decision: { key: s.key, evidence: s.evidence, status: "dismissed" },
    },
    trip,
  );
  state = JSON.parse(JSON.stringify(state));
  expect(
    visiblePrep(
      smartPrep({ ...trip, name: "Renamed" }, stops, [], []),
      state,
    ).some((r) => r.key === s.key),
  ).toBe(false);
  expect(
    visiblePrep(
      smartPrep(
        trip,
        [stops[0], { ...stops[1], start_date: "2027-05-05" }],
        [],
        [],
      ),
      state,
    ).some((r) => r.key === s.key),
  ).toBe(true);
  expect(
    visiblePrep(
      rules,
      applyPersonalPrep(state, { op: "restore", key: s.key }, trip),
    ),
  ).toEqual(rules);
});
it("uses neutral passport and entry prompts and only verified catalog links, never eligibility claims", () => {
  const rules = smartPrep(trip, stops, [], []);
  expect(rules.find((s) => s.key === "entry:FR")?.official?.url).toBe(
    "https://france-visas.gouv.fr/",
  );
  expect(rules.find((s) => s.key === "passport")?.detail).toContain(
    "If you’re traveling abroad",
  );
  const unknown = smartPrep(
    trip,
    [segment({ location_id: "geo:ZZ:unknown" })],
    [],
    [],
  );
  expect(unknown.some((s) => s.key.startsWith("entry:"))).toBe(false);
  expect(rules.map((s) => s.detail).join(" ")).not.toMatch(
    /visa.free|must apply|six months|eligible|72 hours|visa required/i,
  );
  expect(
    smartPrep({ ...trip, start_date: "", end_date: "" }, [], [], []).some(
      (s) => s.key === "accommodation",
    ),
  ).toBe(false);
});
it("seeds only once, preserves deletion, supports personal CRUD/categories and deduplicates optional extras", () => {
  const themed = { ...trip, theme: "Tropical" };
  let state = applyPersonalPrep(
    emptyPersonalPrep(),
    { op: "initialize" },
    themed,
  );
  expect(state.items).toHaveLength(7);
  const removed = state.items[0].id;
  state = applyPersonalPrep(state, { op: "remove-item", id: removed }, themed);
  state = applyPersonalPrep(
    JSON.parse(JSON.stringify(state)),
    { op: "initialize" },
    themed,
  );
  expect(state.items).toHaveLength(6);
  expect(state.items.some((i) => i.title === "Shirts")).toBe(false);
  state = applyPersonalPrep(
    state,
    { op: "category", title: "Camera gear" },
    themed,
  );
  const item = {
    id: crypto.randomUUID(),
    title: "Camera",
    category: "Camera gear",
    packed: false,
  };
  state = applyPersonalPrep(state, { op: "item", item }, themed);
  state = applyPersonalPrep(
    state,
    { op: "item", item: { ...item, category: "Electronics", packed: true } },
    themed,
  );
  expect(state.items.find((i) => i.id === item.id)).toMatchObject({
    category: "Electronics",
    packed: true,
  });
  state = applyPersonalPrep(
    state,
    { op: "extras", keys: ["spf", "swimwear"] },
    themed,
  );
  state = applyPersonalPrep(
    state,
    { op: "extras", keys: ["spf", "swimwear"] },
    themed,
  );
  expect(state.items.filter((i) => i.title === "SPF")).toHaveLength(1);
  expect(packingExtras(trip)).toEqual([]);
  expect(
    packingExtras({
      ...trip,
      draft_data: { destinations: [{ id: "geo:SG:saved-location" }] },
    }).map((e) => e.key),
  ).toEqual(["spf", "repellent", "swimwear"]);
  const reminder = {
    id: crypto.randomUUID(),
    title: "Call the sitter",
    due: null,
    done: false,
  };
  state = applyPersonalPrep(state, { op: "reminder", reminder }, themed);
  state = applyPersonalPrep(
    state,
    {
      op: "reminder",
      reminder: { ...reminder, due: "2027-04-26", done: true },
    },
    themed,
  );
  expect(state.reminders[0]).toMatchObject({ done: true, due: "2027-04-26" });
  state = applyPersonalPrep(
    state,
    { op: "remove-reminder", id: reminder.id },
    themed,
  );
  expect(state.reminders).toEqual([]);
});
it("Up next contains saved upcoming reservations only and excludes cancelled and invalid dates", () => {
  const records = [
    booking({ id: "past", start_date: "2027-04-01" }),
    booking({ id: "cancelled", reservation_status: "cancelled" }),
    booking({ id: "invalid", start_date: "" }),
    booking({ id: "later", start_date: "2027-05-04" }),
    booking({ id: "earlier", start_date: "2027-05-02" }),
  ];
  expect(upcomingBookings(records, "2027-04-25").map((b) => b.id)).toEqual([
    "earlier",
    "later",
  ]);
});
