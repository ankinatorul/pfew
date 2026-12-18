import type { ElementType, ReactNode } from "react";
import { ArrowRight, CalendarDays, MapPin, Tickets } from "lucide-react";
import type { TripOverview } from "../lib/trip-overview";
import type { TripRole } from "../lib/trip-role";
import type { Booking } from "../lib/essentials";
import { dueLabel, type PrepPreviewItem } from "../lib/smart-prep";
import { TripHeaderTiming } from "./trip-header-timing";

export type UpcomingOverviewData = {
  preview: PrepPreviewItem[];
  urgent: PrepPreviewItem[];
  next: Booking[];
  today: string;
  prepAvailable: boolean;
  bookingsAvailable: boolean;
};
export function UpcomingOverview({
  model,
  data,
  role,
  shareAction,
  mapCard,
  LinkComponent = "a",
}: {
  model: TripOverview;
  data: UpcomingOverviewData;
  role: TripRole;
  shareAction?: ReactNode;
  mapCard?: ReactNode;
  LinkComponent?: ElementType;
}) {
  const base = `/trips/${model.tripId}`;
  const urgent = data.urgent.slice(0, 3);
  const preview = data.preview
    .filter((i) => !data.urgent.some((u) => u.key === i.key))
    .slice(0, 3);
  return (
    <div className="trip-overview upcoming-overview">
      <header className="overview-header">
        <div className="overview-heading">
          <div className="overview-title-line">
            <h1>{model.name}</h1>
            {shareAction || (
              <details className="overview-actions">
                <summary aria-label="Trip actions">•••</summary>
                <nav aria-label="Trip management">
                  {role !== "viewer" && (
                    <>
                      <LinkComponent href={base + "?view=settings"}>
                        Edit trip
                      </LinkComponent>
                      <LinkComponent href={base + "?view=destinations"}>
                        Manage destinations
                      </LinkComponent>
                    </>
                  )}
                  {role === "owner" && (
                    <LinkComponent href={base + "?view=people"}>
                      Manage travelers
                    </LinkComponent>
                  )}
                </nav>
              </details>
            )}
          </div>
          <p className="overview-destination">
            <MapPin size={15} aria-hidden="true" />
            {model.destination || "Destination not saved"}
            {model.destinations.length > 1 &&
              ` · +${model.destinations.length - 1} more`}
          </p>
          <p className="overview-date-line">
            <CalendarDays size={15} aria-hidden="true" />
            {model.dates.label}
          </p>
        </div>
      </header>
      {role === "viewer" && (
        <p className="overview-viewer-note" role="status">
          You have view-only access to this shared trip. Personal prep is yours
          to edit.
        </p>
      )}
      <div className="upcoming-countdown-strip">
        <TripHeaderTiming
          {...model.timing}
          initialPhase={model.phase}
          countdown={model.dates.countdown}
        />
      </div>
      {!!urgent.length && (
        <section
          className="upcoming-due-panel"
          aria-labelledby="upcoming-due-title"
        >
          <h2 id="upcoming-due-title">Due for your attention</h2>
          <ul>
            {urgent.map((item) => (
              <li key={item.key}>
                <LinkComponent href={item.href}>
                  <span>
                    {item.title}
                    <small>{dueLabel(item.due, data.today)}</small>
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </LinkComponent>
              </li>
            ))}
          </ul>
          {data.urgent.length > 3 && (
            <LinkComponent href={base + "?view=prep"}>
              View all due items →
            </LinkComponent>
          )}
        </section>
      )}
      {mapCard}
      <div className="upcoming-overview-grid">
        <section
          className="overview-card upcoming-prep-preview"
          aria-labelledby="upcoming-prep-title"
        >
          <div className="prep-section-heading">
            <h2 id="upcoming-prep-title">Before you go</h2>
            <span className="prep-count">{data.preview.length}</span>
          </div>
          {!data.prepAvailable && (
            <p className="prep-meta">
              Personal preparation is unavailable right now. You can still
              review your saved trip details.
            </p>
          )}
          {preview.length ? (
            <ul className="upcoming-preview-list">
              {preview.map((item) => (
                <li key={item.key}>
                  <LinkComponent href={item.href}>
                    <span>
                      {item.title}
                      {item.due && (
                        <small>{dueLabel(item.due, data.today)}</small>
                      )}
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </LinkComponent>
                </li>
              ))}
            </ul>
          ) : (
            <p className="prep-empty">
              {urgent.length
                ? "Your due items are listed above."
                : "You’re caught up for now."}
            </p>
          )}
          <LinkComponent
            className="prep-action-link"
            href={base + "?view=prep"}
          >
            Open Prep <ArrowRight size={15} aria-hidden="true" />
          </LinkComponent>
        </section>
        <section
          className="overview-card upcoming-next"
          aria-labelledby="upcoming-next-title"
        >
          <div className="prep-section-heading">
            <h2 id="upcoming-next-title">Up next</h2>
            <Tickets size={20} aria-hidden="true" />
          </div>
          {!data.bookingsAvailable ? (
            <p className="prep-empty">Saved reservations couldn’t be loaded.</p>
          ) : !data.next.length ? (
            <p className="prep-empty">No upcoming reservations saved yet.</p>
          ) : (
            <ul>
              {data.next.map((booking) => (
                <li key={booking.id}>
                  <LinkComponent
                    href={`${base}?view=bookings&edit=${booking.id}`}
                  >
                    <span className="upcoming-booking-date">
                      {new Intl.DateTimeFormat("en", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      }).format(new Date(booking.start_date + "T12:00:00Z"))}
                    </span>
                    <span>
                      <strong>{booking.title}</strong>
                      <small>
                        {booking.category === "accommodation"
                          ? "Stay"
                          : booking.category}
                        {booking.local_time &&
                          ` · ${booking.local_time.slice(0, 5)} (${booking.timezone})`}
                      </small>
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </LinkComponent>
                </li>
              ))}
            </ul>
          )}
          <LinkComponent
            className="prep-action-link"
            href={base + "?view=bookings"}
          >
            Open bookings <ArrowRight size={15} aria-hidden="true" />
          </LinkComponent>
        </section>
      </div>
    </div>
  );
}
