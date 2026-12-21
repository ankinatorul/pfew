import type { ElementType, ReactNode } from "react";
import type { Booking } from "../lib/essentials";
import type { PrepPreviewItem } from "../lib/smart-prep";
import { currentTripHref, shortTripDates } from "../lib/trip-navigation";
import type { TripOverview } from "../lib/trip-overview";
import type { TripRole } from "../lib/trip-role";
export type UpcomingOverviewData = {
  preview: PrepPreviewItem[];
  urgent: PrepPreviewItem[];
  next: Booking[];
  today: string;
  prepAvailable: boolean;
  bookingsAvailable: boolean;
  prepPreview?: ReactNode;
};
export function UpcomingOverview({
  model,
  data,
  mapCard,
  shareAction,
  costCard,
  LinkComponent = "a",
}: {
  model: TripOverview;
  data: UpcomingOverviewData;
  role: TripRole;
  shareAction?: ReactNode;
  costCard?: ReactNode;
  mapCard?: ReactNode;
  LinkComponent?: ElementType;
}) {
  return (
    <div className="upcoming-overview">
      <p className="date-label mobile-date">
        {shortTripDates(model.timing.start, model.timing.end)}
      </p>
      <div className={shareAction ? "upcoming-hero" : undefined}>
        <section className="lav upcoming-countdown-strip">
          {model.dates.countdown === 0 ? (
            <h2 style={{ margin: 0 }}>Departure day</h2>
          ) : (
            <h2 style={{ margin: 0 }}>
              <span className="countdown-number">
                {model.dates.countdown ?? ""}
              </span>{" "}
              <span className="countdown-label">days to go</span>
            </h2>
          )}
        </section>
        {shareAction}
      </div>
      {costCard}
      {!data.bookingsAvailable&&<p role="status" className="muted">Saved reservations couldn’t be loaded.</p>}
      {mapCard}
      {data.prepPreview || (
        <section className="prep-preview">
          <div className="row">
            <h3>Before you go</h3>
            <LinkComponent
              className="link"
              href={`/trips/${model.tripId}?view=prep`}
            >
              See more →
            </LinkComponent>
          </div>
          <div className="task-list">
            {data.preview.slice(0, 4).map((item) => (
              <div className="checkline" key={item.key}>
                <input type="checkbox" disabled aria-label={item.title} />
                <span>
                  <LinkComponent href={currentTripHref(item.href)}>
                    {item.title}
                  </LinkComponent>
                </span>
              </div>
            ))}
            {!data.preview.length && (
              <p className="muted">
                {data.prepAvailable
                  ? "All set."
                  : "Prep is unavailable right now."}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
