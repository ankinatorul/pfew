import type { ElementType } from "react";
import type { TripCost } from "../lib/trip-cost";

// "€1,240" or "€12.50": no decimals for whole amounts, local symbol.
export function costMoney(currency: string, value: number) {
  const whole = Number.isInteger(Math.round(value * 100) / 100);
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function TripCostCard({
  cost,
  tripId,
  LinkComponent = "a",
}: {
  cost: TripCost;
  tripId: string;
  LinkComponent?: ElementType;
}) {
  const { main, budget, left } = cost,
    m = (value: number) => costMoney(main.currency, value),
    scale = Math.max(budget ?? 0, main.total) || 1,
    over = left !== null && left < 0;
  return (
    <section className="trip-cost" aria-labelledby="trip-cost-title">
      <div className="trip-cost-head">
        <h3 id="trip-cost-title">Trip cost</h3>
        <LinkComponent className="link" href={`/trips/${tripId}?view=budget`}>
          Budget →
        </LinkComponent>
      </div>
      {cost.empty ? (
        <p className="muted trip-cost-empty">
          Nothing spent yet. Add prices to your bookings or log an expense to
          see it add up here.
        </p>
      ) : (
        <>
          <p className="trip-cost-main">
            <strong>{m(main.spent)}</strong>
            <span>spent so far</span>
          </p>
          <div
            className={"trip-cost-bar" + (over ? " over" : "")}
            role="img"
            aria-label={
              budget === null
                ? `${m(main.spent)} spent of ${m(main.total)} in total`
                : `${m(main.total)} of a ${m(budget)} budget`
            }
          >
            <span
              className="spent"
              style={{ width: `${(main.spent / scale) * 100}%` }}
            />
            <span
              className="to-pay"
              style={{ width: `${(main.toPay / scale) * 100}%` }}
            />
          </div>
          {budget !== null && left !== null && (
            <p className={"trip-cost-budget" + (over ? " over" : "")}>
              {over
                ? `${m(-left)} over your ${m(budget)} budget`
                : `${m(left)} left of your ${m(budget)} budget`}
            </p>
          )}
          <dl className="trip-cost-stats">
            <div>
              <dt>
                <i className="dot spent" aria-hidden="true" />
                Spent
              </dt>
              <dd>{m(main.spent)}</dd>
            </div>
            <div>
              <dt>
                <i className="dot to-pay" aria-hidden="true" />
                Still to pay
              </dt>
              <dd>{m(main.toPay)}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{m(main.total)}</dd>
            </div>
          </dl>
          {cost.others.map((other) => (
            <p className="trip-cost-note" key={other.currency}>
              Plus {costMoney(other.currency, other.spent)} spent
              {other.toPay
                ? ` and ${costMoney(other.currency, other.toPay)} to pay`
                : ""}{" "}
              in {other.currency}
            </p>
          ))}
          {cost.unpriced > 0 && (
            <p className="trip-cost-note">
              {cost.unpriced === 1
                ? "1 booking has no price yet."
                : `${cost.unpriced} bookings have no price yet.`}
            </p>
          )}
        </>
      )}
    </section>
  );
}
