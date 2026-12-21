"use client";
import { useId, useState } from "react";
import type { CollectionEntry } from "../lib/booking-collection";
import { bookingCurrencies, bookingCurrency } from "../lib/booking-payment";
import { bookingPlaceFields } from "../lib/booking-place-fields";
import {
  bookingDateError,
  type SearchCenter,
} from "../lib/booking-place-search";
import type { Trip } from "../lib/domain";
import type { ResolvedLocation } from "../lib/location-types";
import {
  simpleBookingType,
  simpleBookingTypes,
  transportModes,
  type SimpleBookingType,
} from "../lib/simple-booking";
import { LocationPicker } from "./location-picker";
import { SmartBookingName } from "./smart-booking-name";

export function SimpleBookingFields({
  entry,
  trip,
  paymentDueReady = false,
  onLocationChange,
  confirmationHref,
  searchCenters = [],
}: {
  entry: CollectionEntry;
  trip: Trip;
  paymentDueReady?: boolean;
  confirmationHref?: string;
  searchCenters?: SearchCenter[];
  onLocationChange?: (
    location: ResolvedLocation | null,
    end: boolean,
    name?: string,
    address?: string,
  ) => void;
}) {
  const [type, setType] = useState<SimpleBookingType>(
    simpleBookingType(entry.fields.category),
  );
  const [placeOpen, setPlaceOpen] = useState(false);
  // Transport subtype; new transport defaults to a flight.
  const [mode, setMode] = useState(
    transportModes.some((m) => m.category === entry.fields.category)
      ? String(entry.fields.category)
      : "flight",
  );
  const flight = type === "Transport" && mode === "flight";
  const [payment, setPayment] = useState(
    String(entry.fields.payment_status || "unknown"),
  );
  const value = (key: string) => String(entry.fields[key] ?? "");
  const initial = bookingPlaceFields(entry.fields);
  const [plainName, setPlainName] = useState(initial.title),
    [placeText, setPlaceText] = useState(
      type === "Other" ? initial.title || initial.place : initial.place,
    ),
    [customTitle, setCustomTitle] = useState<string | null>(
      type !== "Other" && initial.customTitle ? initial.title : null,
    );
  const [arrangement, setArrangement] = useState(
    String(
      entry.fields.payment_arrangement ||
        (entry.fields.payment_due_date
          ? "due_date"
          : entry.fields.payment_status === "unpaid"
            ? "unspecified"
            : "property"),
    ),
  );
  const [deadline, setDeadline] = useState(
    String(entry.fields.payment_due_date || ""),
  );
  const currency = bookingCurrency(entry.fields.currency, trip.currency);
  const [addressAuto, setAddressAuto] = useState(
    !initial.address ||
      initial.address === initial.place ||
      initial.address === value("location_label") ||
      initial.address === initial.title,
  );
  const [address, setAddress] = useState(initial.address),
    [addressEdited, setAddressEdited] = useState(false),
    [selectedLabel, setSelectedLabel] = useState(value("location_label"));
  const relevant = type !== "Transport",
    name = relevant ? (customTitle ?? placeText) : plainName;
  const [start, setStart] = useState(value("start_date")),
    [end, setEnd] = useState(value("end_date")),
    [linked, setLinked] = useState(initial.linked);
  const dateErrorId = useId();
  const dateError = bookingDateError(start, end, type);
  function changePlace(next: string) {
    if (type === "Other") setCustomTitle(null);
    setPlaceText(next);
    setSelectedLabel(next);
    if (linked && next !== placeText) {
      setLinked(false);
      const keepAddress =
        addressEdited ||
        (!addressAuto &&
          address !== selectedLabel &&
          address !== placeText &&
          address !== initial.title);
      const nextAddress = keepAddress ? address : "";
      setAddress(nextAddress);
      onLocationChange?.(null, false, customTitle ?? next, nextAddress);
    }
  }
  return (
    <div className="simple-booking-fields">
      {confirmationHref && (
        <a
          className="link"
          href={confirmationHref}
          target="_blank"
          rel="noreferrer"
        >
          Open confirmation
        </a>
      )}
      <input
        type="hidden"
        name="timezone"
        value={value("timezone") || trip.timezone}
      />
      <fieldset className="booking-choice-pills" aria-label="Booking type">
        <legend>Type of booking</legend>
        {simpleBookingTypes.map((choice) => (
          <label key={choice}>
            <input
              type="radio"
              name="booking_type"
              value={choice}
              checked={type === choice}
              onChange={() => {
                setPlainName(name);
                if (choice !== "Transport" && !relevant && !linked)
                  setPlaceText(name);
                if (choice !== "Stay" && arrangement === "property")
                  setArrangement("due_date");
                setType(choice);
              }}
            />
            <span>{choice}</span>
          </label>
        ))}
      </fieldset>
      {relevant ? (
        <SmartBookingName
          value={placeText}
          kind={type}
          centers={searchCenters}
          onChange={changePlace}
          onSelect={(place, providedAddress) => {
            if (type === "Other") setCustomTitle(null);
            const keep =
              addressEdited ||
              (!addressAuto &&
                !!address &&
                address !== selectedLabel &&
                address !== placeText &&
                address !== initial.title);
            const next = keep ? address : providedAddress || place.label;
            setPlaceText(place.city);
            setSelectedLabel(place.label);
            setAddress(next);
            setAddressAuto(!keep);
            setLinked(true);
            onLocationChange?.(place, false, customTitle ?? place.city, next);
          }}
        />
      ) : (
        <>
          <fieldset
            className="booking-choice-pills transport-modes"
            aria-label="Transport type"
          >
            <legend>Getting there by</legend>
            {transportModes.map((m) => (
              <label key={m.category}>
                <input
                  type="radio"
                  name="transport_category"
                  value={m.category}
                  checked={mode === m.category}
                  onChange={() => setMode(m.category)}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
          <div className={flight ? "simple-booking-pair" : undefined}>
            <label className="field">
              {flight ? "Flight number" : "Transport name"}
              <input
                name="title"
                data-booking-primary-field
                required
                maxLength={200}
                value={name}
                onChange={(e) => setPlainName(e.target.value)}
                placeholder={
                  flight ? "e.g. TG 104" : "e.g. Train to Chiang Mai"
                }
              />
            </label>
            {flight && (
              <label className="field">
                Airline (optional)
                <input
                  name="provider"
                  maxLength={200}
                  defaultValue={value("provider")}
                  placeholder="e.g. Thai Airways"
                />
              </label>
            )}
          </div>
        </>
      )}
      {relevant && (
        <>
          <input type="hidden" name="title" value={name} />
          <input type="hidden" name="location_label" value={selectedLabel} />
          <input
            type="hidden"
            name="booking_title_custom"
            value={customTitle !== null ? "yes" : "no"}
          />
        </>
      )}
      {type === "Transport" && (
        <div className="simple-booking-pair">
          <label className="field">
            {flight ? "From airport" : "Pickup (optional)"}
            <input
              name="origin"
              defaultValue={value("origin")}
              placeholder={flight ? "e.g. Bangkok (BKK)" : undefined}
            />
          </label>
          <label className="field">
            {flight ? "To airport" : "Drop-off (optional)"}
            <input
              name="destination"
              defaultValue={value("destination")}
              placeholder={flight ? "e.g. Chiang Mai (CNX)" : undefined}
            />
          </label>
        </div>
      )}
      <div className="simple-booking-pair">
        <label className="field">
          {type === "Stay"
            ? "Check-in date"
            : type === "Transport"
              ? "Departure date"
              : "Date"}
          <input
            type="date"
            name="start_date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        {(type === "Stay" || type === "Transport") && (
          <label className="field">
            {type === "Stay" ? "Check-out date" : "Arrival date"}
            <input
              type="date"
              name="end_date"
              value={end}
              min={start || undefined}
              aria-invalid={!!dateError}
              aria-describedby={dateError ? dateErrorId : undefined}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        )}
        {type !== "Stay" && type !== "Transport" && (
          <label className="field">
            Time (optional)
            <input
              name="local_time"
              type="time"
              defaultValue={value("local_time")}
            />
          </label>
        )}
        {(type === "Stay" || type === "Transport") && (
          <>
            <label className="field">
              {type === "Stay"
                ? "Check-in time"
                : flight
                  ? "Departure time (local)"
                  : "Departure time (optional)"}
              <input
                name="local_time"
                type="time"
                defaultValue={value("local_time")}
              />
            </label>
            <label className="field">
              {type === "Stay"
                ? "Check-out time"
                : flight
                  ? "Arrival time (local)"
                  : "Arrival time (optional)"}
              <input
                name="end_local_time"
                type="time"
                defaultValue={value("end_local_time")}
              />
            </label>
          </>
        )}
      </div>
      {dateError && (
        <p id={dateErrorId} className="booking-date-error" role="alert">
          {dateError}
        </p>
      )}
      <label className="field">
        Booking reference (optional)
        <input
          name="reference"
          maxLength={200}
          defaultValue={value("reference")}
        />
      </label>
      <div className="simple-booking-pair">
        <label className="field">
          Cost
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            defaultValue={value("price")}
          />
        </label>
        <label className="field">
          Currency
          <select name="currency" aria-label="Currency" defaultValue={currency}>
            {!bookingCurrencies.includes(
              currency as (typeof bookingCurrencies)[number],
            ) && <option value={currency}>{currency}</option>}
            {bookingCurrencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <fieldset
        className="booking-choice-pills booking-payment-pills"
        aria-label="Payment"
      >
        <legend>Payment</legend>
        {[
          ["paid", "Paid"],
          ["unpaid", "Pay later"],
          ["unknown", "Not set"],
        ].map(([key, label]) => (
          <label key={key}>
            <input
              type="radio"
              name="payment_status"
              value={key}
              checked={payment === key}
              onChange={() => setPayment(key)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      {payment === "partial" && (
        <>
          <input type="hidden" name="payment_status" value="partial" />
          <small>Partially paid (saved).</small>
        </>
      )}
      {payment === "unpaid" && (
        <>
          <fieldset disabled={!paymentDueReady} className="payment-choice">
            {(type === "Stay"
              ? [
                  ["property", "Pay at property"],
                  ["due_date", "Payment due"],
                ]
              : [["due_date", "Payment due"]]
            ).map(([key, label]) => (
              <label key={key}>
                <input
                  type="radio"
                  name="payment_arrangement"
                  value={key}
                  checked={arrangement === key}
                  onChange={() => setArrangement(key)}
                />
                {label}
              </label>
            ))}
            {arrangement === "unspecified" && (
              <input
                type="hidden"
                name="payment_arrangement"
                value="unspecified"
              />
            )}
          </fieldset>
          {arrangement === "due_date" && (
            <label className="field">
              Payment due by
              <input
                name="payment_due_date"
                aria-label="Payment due by"
                type="date"
                value={deadline}
                required
                disabled={!paymentDueReady}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
          )}
          {!paymentDueReady && (
            <small>Payment arrangements are unavailable.</small>
          )}
        </>
      )}
      {paymentDueReady &&
        payment === "unpaid" &&
        arrangement === "property" && (
          <input type="hidden" name="payment_due_date" value="" />
        )}
      {paymentDueReady && payment !== "unpaid" && (
        <>
          <input type="hidden" name="payment_arrangement" value="unspecified" />
          <input type="hidden" name="payment_due_date" value="" />
        </>
      )}
      {type === "Other" && (
        <input type="hidden" name="destination" value={address} />
      )}
      {type !== "Other" && Boolean(name || initial.address) && (
        <details
          className="simple-booking-place"
          onToggle={(e) => setPlaceOpen(e.currentTarget.open)}
        >
          <summary>Location details (optional)</summary>
          {type === "Transport" ? (
            <>
              {placeOpen && (
                <>
                  <LocationPicker
                    compact
                    label="Find pickup"
                    initialId={value("location_id")}
                    initialLabel={value("location_label")}
                    onResolved={(p) => onLocationChange?.(p, false)}
                  />
                  <LocationPicker
                    compact
                    label="Find drop-off"
                    name="end_location_id"
                    initialId={value("end_location_id")}
                    initialLabel={value("end_location_label")}
                    onResolved={(p) => onLocationChange?.(p, true)}
                  />
                </>
              )}
            </>
          ) : (
            <>
              {linked ? (
                <input type="hidden" name="destination" value={address} />
              ) : (
                <label className="field">
                  Address (optional)
                  <input
                    name="destination"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      setAddressEdited(true);
                    }}
                  />
                </label>
              )}
              <label className="field">
                Booking title (optional)
                <input
                  value={customTitle ?? ""}
                  placeholder={placeText || "Use place name"}
                  maxLength={200}
                  onChange={(e) => setCustomTitle(e.target.value || null)}
                />
              </label>
            </>
          )}
        </details>
      )}
    </div>
  );
}
