import { it, expect } from "vitest";
import { tripCost } from "../lib/trip-cost";

const booking = (
  price: number | null,
  payment_status: "paid" | "partial" | "unpaid" | "unknown",
  extra: Record<string, unknown> = {},
) =>
  ({
    price,
    paid_amount: 0,
    payment_status,
    currency: "EUR",
    reservation_status: "confirmed",
    ...extra,
  }) as Parameters<typeof tripCost>[2][number];

it("adds what was paid and logged, and what is still to pay", () => {
  const cost = tripCost(
    "EUR",
    1000,
    [
      booking(86, "paid"),
      booking(320, "unpaid"),
      booking(200, "partial", { paid_amount: 50 }),
      booking(99, "paid", { reservation_status: "cancelled" }),
      booking(null, "unknown"),
    ],
    [
      { amount: 12.5, currency: "EUR", booking_id: null },
      // A booking's payment logged as an expense is not counted twice.
      { amount: 86, currency: "EUR", booking_id: "b1" },
      { amount: 40, currency: "USD" },
    ],
  );
  expect(cost.main).toEqual({
    currency: "EUR",
    spent: 148.5,
    toPay: 470,
    total: 618.5,
  });
  expect(cost.left).toBe(381.5);
  expect(cost.others).toEqual([
    { currency: "USD", spent: 40, toPay: 0, total: 40 },
  ]);
  expect(cost.unpriced).toBe(1);
  expect(cost.unpaidBookings).toBe(2);
  expect(cost.empty).toBe(false);
});

it("reports going over budget and an empty trip", () => {
  expect(tripCost("EUR", 100, [booking(150, "paid")], []).left).toBe(-50);
  const empty = tripCost("EUR", null, [], []);
  expect(empty.empty).toBe(true);
  expect(empty.left).toBeNull();
  expect(empty.main.total).toBe(0);
});
