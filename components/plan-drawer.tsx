"use client";
import {
  useState,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";
import type { MoneyResult } from "../lib/booking-budget";
import { emptyCollectionEntry } from "../lib/booking-collection";
import { bookingCurrencies, bookingCurrency } from "../lib/booking-payment";
import type { Trip } from "../lib/domain";
import { activityCategories, type ActivityInput } from "../lib/itinerary-input";
import { BookingDrawer } from "./booking-drawer";
import { bookingForm } from "./booking-quick-edit";

export type FlightSaver = {
  timezone: string;
  paymentDueReady: boolean;
  save: (form: FormData) => Promise<MoneyResult>;
};

const emptyFlight = {
  number: "",
  airline: "",
  from: "",
  to: "",
  departs: "",
  arrives: "",
  arrivalDay: "",
  reference: "",
  price: "",
};

function dayTitle(day: string) {
  const date = new Date(day + "T00:00:00Z");
  return Number.isNaN(date.getTime())
    ? "your trip"
    : date.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });
}

// Adds or edits one itinerary plan. New plans can be an activity or a flight
// in the same drawer: the switch at the top never moves, only the fields
// below it change. Essentials first; everything optional is one tap away.
export function PlanDrawer({
  trip,
  editor,
  setEditor,
  isNew,
  destinations,
  pending,
  error,
  returnFocus,
  titleRef,
  formRef,
  flight,
  onSave,
  onClose,
  children,
}: {
  trip: Trip;
  editor: ActivityInput;
  setEditor: Dispatch<SetStateAction<ActivityInput | null>>;
  isNew: boolean;
  destinations: { id: string; label: string }[];
  pending: boolean;
  error: string;
  returnFocus: HTMLElement | null;
  titleRef: RefObject<HTMLInputElement | null>;
  formRef: RefObject<HTMLFormElement | null>;
  // Offered for new plans when the user can add bookings.
  flight?: FlightSaver;
  onSave: (event: FormEvent) => void;
  onClose: () => void;
  // Extra actions for a saved plan (complete, move, remove).
  children?: ReactNode;
}) {
  const [initial] = useState(editor),
    [kind, setKind] = useState<"activity" | "flight">("activity"),
    [details, setDetails] = useState(
      () =>
        !!(
          editor.location ||
          editor.notes ||
          editor.category ||
          (editor.end && !editor.start)
        ),
    ),
    [flightForm, setFlight] = useState(emptyFlight),
    [flightDetails, setFlightDetails] = useState(false),
    [currency, setCurrency] = useState(() =>
      bookingCurrency("", trip.currency),
    ),
    [flightId] = useState(() => crypto.randomUUID()),
    [flightBusy, setFlightBusy] = useState(false),
    [flightError, setFlightError] = useState("");
  const f = flightForm,
    busy = pending || flightBusy,
    activityDirty = (Object.keys(initial) as (keyof ActivityInput)[]).some(
      (key) => initial[key] !== editor[key],
    ),
    flightDirty = Object.values(f).some((value) => value.trim()),
    set = (patch: Partial<ActivityInput>) =>
      setEditor((current) => (current ? { ...current, ...patch } : current));
  const setF = (patch: Partial<typeof emptyFlight>) =>
    setFlight((current) => ({ ...current, ...patch }));

  function close() {
    if (busy) return;
    if (
      (activityDirty || flightDirty) &&
      !window.confirm("Discard what you’ve typed?")
    )
      return;
    onClose();
  }

  async function saveFlight(event: FormEvent) {
    event.preventDefault();
    if (!flight || flightBusy) return;
    if (!f.number.trim()) {
      setFlightError("Add the flight number, e.g. TG 104.");
      return;
    }
    if (f.price && !(Number(f.price) >= 0)) {
      setFlightError("Enter a valid cost.");
      return;
    }
    const day = editor.day,
      fields = {
        ...emptyCollectionEntry(flightId).fields,
        category: "flight",
        title: f.number.trim(),
        provider: f.airline.trim(),
        origin: f.from.trim(),
        destination: f.to.trim(),
        start_date: day,
        end_date: f.arrivalDay && f.arrivalDay > day ? f.arrivalDay : day,
        local_time: f.departs,
        end_local_time: f.arrives,
        timezone: flight.timezone,
        end_timezone: "",
        reference: f.reference.trim(),
        price: f.price,
        paid_amount: "",
        currency,
        payment_status: "unknown",
        payment_arrangement: "unspecified",
        payment_due_date: "",
        notes: "",
        travelers: "",
        segment_id: "",
      };
    const built = bookingForm({
      trip,
      id: flightId,
      fields,
      revision: 0,
      paymentDueReady: flight.paymentDueReady,
      verification: "user confirmed",
    });
    if ("error" in built) {
      setFlightError(built.error);
      return;
    }
    setFlightBusy(true);
    setFlightError("");
    try {
      const result = await flight.save(built.form);
      if (result.error) setFlightError(result.error);
      else onClose();
    } catch {
      setFlightError(
        "The flight could not be saved. Your input is still here. Check your connection and try again.",
      );
    } finally {
      setFlightBusy(false);
    }
  }

  const shownError = kind === "flight" ? flightError : error;
  return (
    <BookingDrawer
      title={isNew ? `Add to ${dayTitle(editor.day)}` : "Edit plan"}
      busy={busy}
      returnFocus={returnFocus}
      initialFocus="input[name=activity-title]"
      onClose={close}
    >
      <div className="plan-drawer">
        {isNew && flight && (
          <div
            className="plan-kind"
            role="radiogroup"
            aria-label="Type of plan"
          >
            {(["activity", "flight"] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="plan-kind"
                  value={value}
                  checked={kind === value}
                  disabled={busy}
                  onChange={() => setKind(value)}
                />
                <span>{value === "activity" ? "Activity" : "✈ Flight"}</span>
              </label>
            ))}
          </div>
        )}
        {shownError && (
          <p className="booking-drawer-error" role="alert" tabIndex={-1}>
            {shownError}
          </p>
        )}
        {kind === "activity" ? (
          <form
            ref={formRef}
            onSubmit={onSave}
            aria-label="Activity editor"
            className="plan-form"
          >
            <label className="field">
              What’s the plan?
              <input
                ref={titleRef}
                name="activity-title"
                required
                autoComplete="off"
                enterKeyHint="done"
                value={editor.title}
                onChange={(e) => set({ title: e.target.value })}
                placeholder="e.g. Grand Palace, cooking class"
              />
            </label>
            <div className="plan-pair" role="group" aria-label="Time">
              <label className="field">
                <span>
                  From <small>optional</small>
                </span>
                <input
                  type="time"
                  aria-label="Start time"
                  value={editor.start}
                  onChange={(e) => set({ start: e.target.value })}
                />
              </label>
              <label className="field">
                <span>To</span>
                <input
                  type="time"
                  aria-label="End time"
                  value={editor.end}
                  disabled={!editor.start && !editor.end}
                  onChange={(e) => set({ end: e.target.value })}
                />
              </label>
            </div>
            {details ? (
              <div className="plan-details">
                <label className="field">
                  Where
                  <input
                    value={editor.location}
                    autoComplete="off"
                    placeholder="Address or place name"
                    onChange={(e) => set({ location: e.target.value })}
                  />
                </label>
                <label className="field">
                  Note
                  <textarea
                    rows={2}
                    value={editor.notes}
                    placeholder="Tickets, who’s coming, what to bring…"
                    onChange={(e) => set({ notes: e.target.value })}
                  />
                </label>
                <div className="plan-chips" role="group" aria-label="Category">
                  <span className="plan-chips-label">Category</span>
                  {activityCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={editor.category === c}
                      onClick={() =>
                        set({ category: editor.category === c ? "" : c })
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="plan-pair">
                  <label className="field">
                    Day
                    <input
                      type="date"
                      required
                      min={trip.start_date}
                      max={trip.end_date}
                      value={editor.day}
                      onChange={(e) => set({ day: e.target.value })}
                    />
                  </label>
                  {destinations.length > 1 && (
                    <label className="field">
                      Destination
                      <select
                        value={editor.destination}
                        onChange={(e) => set({ destination: e.target.value })}
                      >
                        <option value="">None</option>
                        {destinations.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="plan-more"
                aria-expanded={false}
                onClick={() => setDetails(true)}
              >
                + Add place, note or category
              </button>
            )}
            {children}
            <div className="plan-actions">
              <button className="plan-save" disabled={busy}>
                {pending ? "Saving…" : isNew ? "Add to day" : "Save"}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={saveFlight}
            aria-label="Flight editor"
            className="plan-form"
            noValidate
          >
            <label className="field">
              Flight number
              <input
                name="flight-number"
                autoComplete="off"
                autoCapitalize="characters"
                autoFocus
                value={f.number}
                placeholder="e.g. TG 104"
                onChange={(e) => setF({ number: e.target.value })}
              />
            </label>
            <div className="plan-pair">
              <label className="field">
                From
                <input
                  autoComplete="off"
                  value={f.from}
                  placeholder="BKK"
                  onChange={(e) => setF({ from: e.target.value })}
                />
              </label>
              <label className="field">
                To
                <input
                  autoComplete="off"
                  value={f.to}
                  placeholder="CNX"
                  onChange={(e) => setF({ to: e.target.value })}
                />
              </label>
            </div>
            <div className="plan-pair">
              <label className="field">
                Departs
                <input
                  type="time"
                  value={f.departs}
                  onChange={(e) => setF({ departs: e.target.value })}
                />
              </label>
              <label className="field">
                Lands
                <input
                  type="time"
                  value={f.arrives}
                  onChange={(e) => setF({ arrives: e.target.value })}
                />
              </label>
            </div>
            {flightDetails ? (
              <div className="plan-details">
                <div className="plan-pair">
                  <label className="field">
                    Airline
                    <input
                      autoComplete="off"
                      value={f.airline}
                      placeholder="e.g. Thai Airways"
                      onChange={(e) => setF({ airline: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    Booking ref
                    <input
                      autoComplete="off"
                      autoCapitalize="characters"
                      value={f.reference}
                      onChange={(e) => setF({ reference: e.target.value })}
                    />
                  </label>
                </div>
                <label className="field">
                  Arrival day, if later
                  <input
                    type="date"
                    min={editor.day}
                    value={f.arrivalDay}
                    onChange={(e) => setF({ arrivalDay: e.target.value })}
                  />
                </label>
                <div className="plan-pair plan-cost">
                  <label className="field">
                    Cost
                    <input
                      inputMode="decimal"
                      value={f.price}
                      placeholder="0.00"
                      onChange={(e) => setF({ price: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    Currency
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      {bookingCurrencies.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="plan-more"
                aria-expanded={false}
                onClick={() => setFlightDetails(true)}
              >
                + Add airline, reference or cost
              </button>
            )}
            <p className="plan-hint">
              Saved to Bookings too, where you can add files and payment.
            </p>
            <div className="plan-actions">
              <button className="plan-save" disabled={busy}>
                {flightBusy ? "Saving…" : "Add flight"}
              </button>
            </div>
          </form>
        )}
      </div>
    </BookingDrawer>
  );
}
