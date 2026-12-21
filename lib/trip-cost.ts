import { cents } from "./booking-budget";
import type { Booking, Expense } from "./essentials";

type CostBooking = Pick<
  Booking,
  "price" | "paid_amount" | "payment_status" | "currency" | "reservation_status"
>;
type CostExpense = Pick<Expense, "amount" | "currency"> & {
  booking_id?: string | null;
};
export type CurrencyCost = {
  currency: string;
  spent: number;
  toPay: number;
  total: number;
};

const num = (value: bigint) => Number(value) / 100;
const money = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === "") return 0n;
  try {
    return cents(value);
  } catch {
    return 0n;
  }
};

// What a trip has cost so far, per currency, without currency conversion.
// Spent: what was paid on bookings plus logged expenses. Expenses linked to a
// booking are its payment, so they are not counted a second time.
// Still to pay: each booking's price minus what was paid on it.
export function tripCost(
  tripCurrency: string,
  budget: number | null,
  bookings: CostBooking[],
  expenses: CostExpense[],
) {
  const totals = new Map<string, { spent: bigint; toPay: bigint }>();
  const at = (currency: string) => {
    let entry = totals.get(currency);
    if (!entry) totals.set(currency, (entry = { spent: 0n, toPay: 0n }));
    return entry;
  };
  let unpriced = 0,
    unpaidBookings = 0;
  for (const b of bookings) {
    if (b.reservation_status === "cancelled") continue;
    if (b.price === null || b.price === undefined) {
      unpriced++;
      continue;
    }
    const price = money(b.price),
      // "Paid" means paid in full; the amount field is for partial payments.
      paid = b.payment_status === "paid" ? price : money(b.paid_amount),
      clamped = paid > price ? price : paid;
    const entry = at(b.currency);
    entry.spent += clamped;
    entry.toPay += price - clamped;
    if (price > clamped) unpaidBookings++;
  }
  for (const e of expenses) {
    if (e.booking_id) continue;
    at(e.currency).spent += money(e.amount);
  }
  const rows: CurrencyCost[] = [...totals]
    .filter(([, v]) => v.spent || v.toPay)
    .map(([currency, v]) => ({
      currency,
      spent: num(v.spent),
      toPay: num(v.toPay),
      total: num(v.spent + v.toPay),
    }));
  const main = rows.find((r) => r.currency === tripCurrency) || {
    currency: tripCurrency,
    spent: 0,
    toPay: 0,
    total: 0,
  };
  return {
    main,
    others: rows
      .filter((r) => r.currency !== tripCurrency)
      .sort((a, b) => a.currency.localeCompare(b.currency)),
    budget,
    // Measured against everything committed, paid or not.
    left:
      budget === null
        ? null
        : num(money(budget.toFixed(2)) - money(main.total.toFixed(2))),
    unpriced,
    unpaidBookings,
    empty: !rows.length,
  };
}
export type TripCost = ReturnType<typeof tripCost>;
