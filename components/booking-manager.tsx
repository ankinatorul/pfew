"use client";
import {
  useEffect,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from "react";
import {
  type ManagedBooking,
  type MoneyResult,
  type PrivateConfirmation,
} from "../lib/booking-budget";
import {
  emptyCollectionEntry,
  type CollectionEntry,
} from "../lib/booking-collection";
import { paymentLabel } from "../lib/booking-payment";
import { bookingSearchCenters } from "../lib/booking-place-search";
import type { Segment, Trip } from "../lib/domain";
import { bookingSchema } from "../lib/essentials";
import { managedBookingEntry, simpleBookingType } from "../lib/simple-booking";
import { requestCollection } from "./booking-collection";
import { BookingDrawer } from "./booking-drawer";
import { PrepNavigation } from "./prep-navigation";
import {
  BookingEditor,
  BookingOptions,
  ExistingTripBookingCreation,
} from "./shared-booking";
export function MoneyHeader({
  trip,
  view,
  LinkComponent = "a",
}: {
  trip: Trip;
  view: "bookings" | "budget" | "packing" | "documents";
  LinkComponent?: ElementType;
}) {
  return (
    <>
      <header className="money-header">
        <div>
          <h1>
            {
              {
                bookings: "Bookings",
                budget: "Your budget",
                packing: "Prep",
                documents: "Your documents",
              }[view]
            }
          </h1>
          <p>
            {
              {
                bookings: "All your reservations, in one happy place.",
                budget: "More adventures, fewer money surprises.",
                packing: "A little less “did I forget…?”",
                documents: "Everything you need, close at hand.",
              }[view]
            }
          </p>
        </div>
      </header>
      {view === "packing" && (
        <>
          <PrepNavigation
            tripId={trip.id}
            view="packing"
            LinkComponent={LinkComponent}
          />
          <h2>Shared packing lists</h2>
        </>
      )}
    </>
  );
}
export type BookingsProps = {
  trip: Trip;
  segments: Segment[];
  bookings: ManagedBooking[];
  attachments: PrivateConfirmation[];
  canEdit: boolean;
  ready: boolean;
  paymentDueReady?: boolean;
  collectionReady: boolean;
  owner: boolean;
  initialEdit?: string;
  initialCreate?: boolean;
  onRefresh?: () => void;
  initialCategory?: string;
  loadError?: string;
  collection: ReactNode;
  fileTools?: Record<string, ReactNode>;
};
export function BookingManager({
  trip,
  segments,
  bookings,
  attachments,
  canEdit,
  ready,
  paymentDueReady = false,
  owner,
  initialEdit,
  initialCreate = false,
  onRefresh,
  initialCategory = "all",
  loadError,
  collection,
  fileTools = {},
  save,
  remove,
  LinkComponent = "a",
}: BookingsProps & {
  save: (form: FormData) => Promise<MoneyResult>;
  remove: (booking: ManagedBooking) => Promise<MoneyResult>;
  LinkComponent?: ElementType;
}) {
  const [category, setCategory] = useState(initialCategory),
    [review] = useState("all"),
    [reservation] = useState("all"),
    [query] = useState(""),
    [details, setDetails] = useState<string | null>(null),
    [editor, setEditor] = useState<{
      id: string;
      item?: ManagedBooking;
    } | null>(() =>
      initialEdit
        ? { id: initialEdit, item: bookings.find((b) => b.id === initialEdit) }
        : initialCreate
          ? { id: crypto.randomUUID() }
          : null,
    ),
    [dirty, setDirty] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const guard = useRef(false),
    detailRef = useRef<HTMLDivElement>(null),
    feedback = useRef<HTMLParagraphElement>(null),
    collectionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  useEffect(() => {
    if (details) {
      detailRef.current?.focus();
      detailRef.current?.scrollIntoView({ block: "start" });
    }
  }, [details]);
  if (loadError)
    return (
      <div className="trip-bookings money-page">
        <MoneyHeader
          trip={trip}
          view="bookings"
          LinkComponent={LinkComponent}
        />
        <p role="alert" className="money-notice">
          {loadError} Saved totals are unavailable, rather than zero.
        </p>
      </div>
    );
  const allowed = canEdit && ready && !loadError;
  const selected = bookings.find((b) => b.id === details);
  const filtered = bookings
    .filter(
      (b) =>
        (category === "all" ||
          b.category === category ||
          simpleBookingType(b.category) === category) &&
        (review === "all" || b.verification === review) &&
        (reservation === "all" ||
          (b.reservation_status || "unknown") === reservation) &&
        [b.title, b.provider, b.reference, b.location_label, b.origin]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        a.start_date.localeCompare(b.start_date) ||
        a.local_time.localeCompare(b.local_time) ||
        a.id.localeCompare(b.id),
    );
  function edit(item?: ManagedBooking) {
    setError("");
    setDirty(false);
    setReturnFocus(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    );
    setDetails(null);
    setEditor({ id: item?.id || crypto.randomUUID(), item });
  }
  async function execute(action: () => Promise<MoneyResult>, close = false) {
    if (guard.current) return;
    guard.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const r = await action();
      if (r.error) {
        setError(r.error);
        requestAnimationFrame(() => feedback.current?.focus());
        return;
      }
      setMessage(r.message || "Saved.");
      if (close) {
        setDirty(false);
        setEditor(null);
        setDetails(null);
      }
    } catch {
      setError(
        "The request was interrupted. Your input is still here. Check your connection and retry.",
      );
    } finally {
      guard.current = false;
      setPending(false);
    }
  }
  async function submit(fields: CollectionEntry["fields"], reviewed = false) {
    if (!editor) return;
    const form = new FormData();
    for (const [key, value] of Object.entries(fields))
      form.set(key, value == null ? "" : String(value));
    form.set("trip_id", trip.id);
    form.set("id", editor.id);
    form.set("revision", String(editor.item?.finance_revision || 0));
    form.set("simplified", "1");
    if (!paymentDueReady) {
      form.delete("payment_due_date");
      form.delete("payment_arrangement");
    }
    form.set(
      "verification",
      reviewed ? "user confirmed" : editor.item?.verification || "unverified",
    );
    const parsed = bookingSchema.safeParse({
      ...fields,
      trip_id: trip.id,
      verification: form.get("verification"),
    });
    if (!parsed.success) {
      // Preserve the existing owner's ability to keep an unfinished manual
      // booking. Use the existing private intake, never fabricate required dates.
      if (owner && !editor.item && (!fields.start_date || !fields.end_date)) {
        await execute(async () => {
          const result = await requestCollection({
            action: "save",
            trip_id: trip.id,
            id: editor.id,
            revision: 0,
            fields,
            review_status: "needs_review",
            reservation_status: "unknown",
          });
          if (!result.error) onRefresh?.();
          return result.error
            ? { error: result.error }
            : {
                message:
                  "Saved for review. Add the remaining details when you’re ready.",
              };
        }, true);
        return;
      }
      setError(
        !fields.start_date || !fields.end_date
          ? "Add the booking dates before saving this scheduled reservation. Your changes are still here."
          : parsed.error.issues[0].message,
      );
      return;
    }
    await execute(() => save(form), true);
  }
  function closeEditor() {
    if (guard.current) return;
    if (dirty && !window.confirm("Discard unsaved booking changes?")) return;
    setEditor(null);
    setDirty(false);
    setError("");
  }
  function files(id: string) {
    return attachments.filter((a) => a.booking_id === id);
  }
  const shortDate = (date: string) =>
    date
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(date + "T12:00:00Z"))
      : "";
  const price = (booking: ManagedBooking) =>
    booking.price === null
      ? "—"
      : new Intl.NumberFormat("en", {
          style: "currency",
          currency: booking.currency,
          maximumFractionDigits: 2,
        }).format(booking.price);
  return (
    <div className="trip-bookings">
      <div className="row">
        <h1>Bookings</h1>
        {canEdit && (
          <button
            type="button"
            disabled={!allowed || pending}
            onClick={() => edit()}
          >
            + Add booking
          </button>
        )}
      </div>
      <div className="pillset booking-filters" aria-label="Booking category">
        {[
          ["all", "All"],
          ["accommodation", "Stays"],
          ["Transport", "Transport"],
          ["activity", "Experiences"],
          ["Other", "Other"],
        ].map(([key, label]) => (
          <button
            type="button"
            className={category === key ? "active" : ""}
            key={key}
            onClick={() => setCategory(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {!ready && (
        <p role="status" className="muted">
          Editing is unavailable right now.
        </p>
      )}
      <section className="booking-list">
        {filtered.length ? (
          filtered.map((booking) => (
            <div
              className="booking-row"
              role="article"
              aria-label={booking.title}
              key={booking.id}
            >
              <span className="symbol" aria-hidden="true">
                {simpleBookingType(booking.category) === "Stay"
                  ? "⌂"
                  : simpleBookingType(booking.category) === "Transport"
                    ? "✈"
                    : simpleBookingType(booking.category) === "Experience"
                      ? "⌖"
                      : "▣"}
              </span>
              <button
                type="button"
                className="booking-name"
                aria-label={booking.title}
                onClick={() =>
                  allowed ? edit(booking) : setDetails(booking.id)
                }
              >
                <strong>{booking.title}</strong>
                <small>
                  {simpleBookingType(booking.category)}
                  {booking.start_date
                    ? " · " + shortDate(booking.start_date)
                    : ""}
                  {booking.end_date && booking.end_date !== booking.start_date
                    ? " – " + shortDate(booking.end_date)
                    : ""}
                </small>
              </button>
              <div className="booking-cost">
                <strong>{price(booking)}</strong>
                <small>
                  {booking.payment_status === "unpaid" &&
                  booking.payment_due_date
                    ? "Due " + shortDate(booking.payment_due_date)
                    : paymentLabel(booking).replace(
                        "at the property",
                        "at property",
                      )}
                </small>
              </div>
            </div>
          ))
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            No bookings here yet.
          </p>
        )}
      </section>
      {owner ? (
        <div ref={collectionRef}>
          <ExistingTripBookingCreation.Provider
            value={{ open: () => edit(), disabled: !allowed || pending }}
          >
            {collection}
          </ExistingTripBookingCreation.Provider>
        </div>
      ) : canEdit ? (
        <BookingOptions
          disabled={!allowed || pending}
          uploadDisabled
          onFiles={() => {}}
          onManual={() => edit()}
        />
      ) : null}
      <p
        ref={feedback}
        tabIndex={-1}
        role={error ? "alert" : "status"}
        className={error ? "error" : "sr-only"}
      >
        {error || message}
      </p>
      {editor && allowed && (
        <ManagedBookingEditor
          key={editor.id}
          entry={
            editor.item
              ? managedBookingEntry(editor.item)
              : {
                  ...emptyCollectionEntry(editor.id),
                  fields: {
                    ...emptyCollectionEntry(editor.id).fields,
                    category:
                      initialCategory !== "all"
                        ? initialCategory
                        : "accommodation",
                    currency: "",
                    timezone: trip.timezone,
                  },
                }
          }
          trip={trip}
          searchCenters={bookingSearchCenters(trip, segments)}
          title={
            editor.item
              ? editor.item.verification === "user confirmed"
                ? "Edit booking"
                : "Review booking"
              : "Add booking manually"
          }
          busy={pending}
          error={error}
          paymentDueReady={paymentDueReady}
          returnFocus={returnFocus}
          onClose={closeEditor}
          onDirty={() => setDirty(true)}
          onSave={submit}
          confirmationHref={
            editor.item &&
            files(editor.item.id).find((f) => f.state === "ready")
              ? "/api/attachments/" +
                files(editor.item.id).find((f) => f.state === "ready")!.id
              : undefined
          }
        >
          {editor.item && (
            <>
              <details className="booking-files">
                <summary>Booking files</summary>
                {files(editor.item.id).map((file) =>
                  file.state === "ready" ? (
                    <p key={file.id}>
                      <a href={"/api/attachments/" + file.id}>
                        Open {file.filename}
                      </a>
                    </p>
                  ) : (
                    <p key={file.id}>{file.filename} · Upload incomplete</p>
                  ),
                )}
                {fileTools[editor.item.id]}
              </details>
              <button
                type="button"
                className="danger"
                disabled={pending}
                onClick={() => {
                  if (window.confirm("Remove this booking?"))
                    void execute(() => remove(editor.item!), true);
                }}
              >
                Remove booking
              </button>
            </>
          )}
        </ManagedBookingEditor>
      )}
      {selected && (
        <BookingDrawer
          title={selected.title}
          busy={false}
          returnFocus={returnFocus}
          onClose={() => setDetails(null)}
        >
          <div ref={detailRef} tabIndex={-1}>
            <p>{selected.reference}</p>
            <p>{paymentLabel(selected)}</p>
            {selected.notes && <p>{selected.notes}</p>}
            {files(selected.id).map((file) =>
              file.state === "ready" ? (
                <p key={file.id}>
                  <a href={"/api/attachments/" + file.id}>
                    Open {file.filename}
                  </a>
                </p>
              ) : (
                <p key={file.id}>{file.filename} · Upload incomplete</p>
              ),
            )}
          </div>
        </BookingDrawer>
      )}
    </div>
  );
}

function ManagedBookingEditor({
  entry,
  onDirty,
  onSave,
  children,
  ...props
}: Omit<
  import("react").ComponentProps<typeof BookingEditor>,
  "onChange" | "onSave"
> & {
  onDirty: () => void;
  onSave: (
    fields: CollectionEntry["fields"],
    reviewed?: boolean,
  ) => Promise<void>;
}) {
  const [reviewed, setReviewed] = useState(false);
  return (
    <BookingEditor
      {...props}
      entry={entry}
      onChange={onDirty}
      onSave={(fields) => onSave(fields, reviewed)}
    >
      {entry.review_status === "needs_review" &&
        (entry.fields.id || entry.method !== "manual") && (
          <label className="booking-review-check">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(event) => setReviewed(event.target.checked)}
            />
            I’ve reviewed these details
          </label>
        )}
      {children}
    </BookingEditor>
  );
}
