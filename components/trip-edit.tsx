import { ArrowLeft } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import type { Trip } from "../lib/domain";
import { tripSectionUrl } from "../lib/trip-navigation";
import { Delete, TripForm } from "./forms";

export function TripEdit({
  trip,
  embedded = false,
  destinationsEditor,
  day,
  canDelete = true,
  LinkComponent = "a",
}: {
  trip: Trip;
  embedded?: boolean;
  destinationsEditor?: ReactNode;
  day?: string;
  canDelete?: boolean;
  LinkComponent?: ElementType;
}) {
  return (
    <section className="trip-edit" aria-labelledby="trip-edit-title">
      {!embedded && (
        <LinkComponent
          className="trip-edit-back"
          href={tripSectionUrl(trip.id, "hub", day)}
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to trip
        </LinkComponent>
      )}
      {!embedded && (
        <header className="trip-edit-heading">
          <span className="eyebrow">Trip details</span>
          <h1 id="trip-edit-title">Edit trip</h1>
        </header>
      )}
      <TripForm trip={trip} />
      {destinationsEditor && (
        <div id="trip-destinations">{destinationsEditor}</div>
      )}
      {canDelete && (
        <div className="trip-edit-danger" role="group" aria-label="Delete trip">
          <Delete id={trip.id} />
        </div>
      )}
    </section>
  );
}
