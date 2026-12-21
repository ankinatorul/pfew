import type { ElementType, ReactNode } from "react";
import { shortTripDates } from "../lib/trip-navigation";
import type { TripOverview } from "../lib/trip-overview";
import type { TripRole } from "../lib/trip-role";
import { ActiveOverview } from "./active-overview";
import {
  UpcomingOverview,
  type UpcomingOverviewData,
} from "./upcoming-overview";
export function TripOverviewView({
  model,
  role,
  mapCard,
  shareAction,
  costCard,
  LinkComponent = "a",
  upcomingData,
}: {
  model: TripOverview;
  role: TripRole;
  taskActions?: Record<string, ReactNode>;
  findingActions?: Record<string, ReactNode>;
  shareAction?: ReactNode;
  costCard?: ReactNode;
  mapCard?: ReactNode;
  LinkComponent?: ElementType;
  upcomingData?: UpcomingOverviewData;
}) {
  if (model.during && model.duringInputs)
    return (
      <ActiveOverview
        {...model.duringInputs}
        plan={model.during}
        role={role}
        shareAction={shareAction}
        costCard={costCard}
        LinkComponent={LinkComponent}
      />
    );
  if (model.phase === "upcoming")
    return (
      <UpcomingOverview
        model={model}
        role={role}
        mapCard={mapCard}
        shareAction={shareAction}
        costCard={costCard}
        LinkComponent={LinkComponent}
        data={
          upcomingData || {
            preview: (model.tasks?.open || []).map((t) => ({
              key: t.id,
              title: t.title,
              due: t.due_date,
              href: `/trips/${model.tripId}?view=prep&group=shared#task-${t.id}`,
            })),
            urgent: [],
            next: model.nextBookings,
            today: model.today,
            prepAvailable: model.tasks !== null,
            bookingsAvailable: model.bookings !== null,
          }
        }
      />
    );
  return (
    <div className="completed-overview">
      <p className="date-label">
        {shortTripDates(model.timing.start, model.timing.end)||"Travel dates not saved"}
      </p>
      <section className="lav">
        <h2 style={{ margin: 0 }}>
          {model.phase === "past"
            ? "Another adventure in the books."
            : "Your adventure"}
        </h2>
      </section>
      {costCard}
      {shareAction}
      {mapCard}
      <div className="grid">
        {["Itinerary", "Bookings"].map((label) => (
          <section key={label}>
            <div className="row">
              <h3>{label}</h3>
              <LinkComponent
                className="link"
                href={`/trips/${model.tripId}?view=${label.toLowerCase()}`}
              >
                View →
              </LinkComponent>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
