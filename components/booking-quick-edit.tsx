"use client";
import { useEffect, useState, type ElementType } from "react";
import type { ManagedBooking, MoneyResult } from "../lib/booking-budget";
import {
  emptyCollectionEntry,
  type CollectionEntry,
} from "../lib/booking-collection";
import { bookingSearchCenters } from "../lib/booking-place-search";
import type { Segment, Trip } from "../lib/domain";
import { bookingSchema } from "../lib/essentials";
import { managedBookingEntry } from "../lib/simple-booking";
import { ManagedBookingEditor } from "./booking-manager";

// Edits one saved booking in place (e.g. from the itinerary) with the same
// drawer and save rules as the Bookings page, without leaving the screen.
// Without `booking` it creates a new one from `draft` (e.g. a flight).
export function BookingQuickEdit({
  trip,
  segments,
  booking,
  draft,
  newTitle = "Add booking",
  paymentDueReady,
  save,
  remove,
  onClose,
  fullHref,
  LinkComponent = "a",
}: {
  trip: Trip;
  segments: Segment[];
  booking?: ManagedBooking;
  draft?: CollectionEntry["fields"];
  newTitle?: string;
  paymentDueReady: boolean;
  save: (form: FormData) => Promise<MoneyResult>;
  remove: (booking: ManagedBooking) => Promise<MoneyResult>;
  onClose: () => void;
  // Bookings page, for files and other options not offered here.
  fullHref: string;
  LinkComponent?: ElementType;
}) {
  const [dirty, setDirty] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [id] = useState(() => booking?.id || crypto.randomUUID()),
    [entry] = useState<CollectionEntry>(() => {
      if (booking) return managedBookingEntry(booking);
      const empty = emptyCollectionEntry(id);
      return {
        ...empty,
        fields: { ...empty.fields, currency: "", ...draft },
      };
    }),
    [returnFocus] = useState(() =>
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    );
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  async function run(action: () => Promise<MoneyResult>) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await action();
      if (result.error) setError(result.error);
      else onClose();
    } catch {
      setError(
        "The request was interrupted. Your input is still here. Check your connection and retry.",
      );
    } finally {
      setPending(false);
    }
  }
  async function submit(fields: CollectionEntry["fields"], reviewed = false) {
    const built = bookingForm({
      trip,
      id,
      fields,
      revision: booking?.finance_revision || 0,
      paymentDueReady,
      verification: reviewed
        ? "user confirmed"
        : booking?.verification || "unverified",
    });
    if ("error" in built) {
      setError(built.error);
      return;
    }
    await run(() => save(built.form));
  }
  function close() {
    if (pending) return;
    if (dirty && !window.confirm("Discard unsaved booking changes?")) return;
    onClose();
  }
  return (
    <ManagedBookingEditor
      entry={entry}
      trip={trip}
      searchCenters={bookingSearchCenters(trip, segments)}
      title={
        !booking
          ? newTitle
          : booking.verification === "user confirmed"
            ? "Edit booking"
            : "Review booking"
      }
      busy={pending}
      error={error}
      paymentDueReady={paymentDueReady}
      returnFocus={returnFocus}
      onClose={close}
      onDirty={() => setDirty(true)}
      onSave={submit}
    >
      {booking && (
        <>
          <p className="muted">
            <LinkComponent className="link" href={fullHref}>
              Booking files and more in Bookings
            </LinkComponent>
          </p>
          <button
            type="button"
            className="danger"
            disabled={pending}
            onClick={() => {
              if (window.confirm("Remove this booking?"))
                void run(() => remove(booking));
            }}
          >
            Remove booking
          </button>
        </>
      )}
    </ManagedBookingEditor>
  );
}

// The form the booking save action expects, validated with the same schema.
// Shared by the quick editor and the itinerary's flight form.
export function bookingForm({
  trip,
  id,
  fields,
  revision,
  paymentDueReady,
  verification,
}: {
  trip: Trip;
  id: string;
  fields: CollectionEntry["fields"];
  revision: number;
  paymentDueReady: boolean;
  verification: string;
}): { form: FormData } | { error: string } {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields))
    form.set(key, value == null ? "" : String(value));
  form.set("trip_id", trip.id);
  form.set("id", id);
  form.set("revision", String(revision));
  form.set("simplified", "1");
  if (!paymentDueReady) {
    form.delete("payment_due_date");
    form.delete("payment_arrangement");
  }
  form.set("verification", verification);
  const parsed = bookingSchema.safeParse({
    ...fields,
    trip_id: trip.id,
    verification,
  });
  if (!parsed.success)
    return {
      error:
        !fields.start_date || !fields.end_date
          ? "Add the booking dates before saving this scheduled reservation. Your changes are still here."
          : parsed.error.issues[0].message,
    };
  return { form };
}
