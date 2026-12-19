"use client";
import {
  useEffect,
  useRef,
  useState,
  type ElementType,
  type FormEvent,
} from "react";
import { days, type Trip } from "../lib/domain";
import { duringTripPlan } from "../lib/during-trip";
import type { Booking } from "../lib/essentials";
import {
  activityCategories,
  activityEnd,
  activityInput,
  dailyItinerary,
  dateRange,
  destinationForDay,
  itineraryDestinations,
  type ActivityInput,
  type ItineraryActivity,
  type ItineraryCommand,
  type ItineraryIdea,
  type ItineraryResult,
} from "../lib/itinerary";
import { localInstant } from "../lib/schedule";
import { simpleBookingType } from "../lib/simple-booking";
import { tripSectionUrl } from "../lib/trip-navigation";
import { BookingDrawer } from "./booking-drawer";
import { TripTimeline, type TimelineRow } from "./trip-timeline";
export type ItineraryProps = {
  trip: Trip;
  segments: ItineraryActivity[];
  bookings: Booking[];
  ideas: ItineraryIdea[];
  initialDay?: string;
  initialExplore?: boolean;
  canEdit: boolean;
  ready: boolean;
  live: boolean;
  pendingBookings: number;
  loadError?: string;
  today: string;
};
export function ItineraryView({
  trip,
  segments,
  bookings,
  ideas,
  initialDay,
  initialExplore = false,
  canEdit,
  ready,
  live,
  pendingBookings,
  loadError,
  today,
  mutate,
  explore,
  onDayChange,
  LinkComponent = "a",
}: ItineraryProps & {
  mutate: (command: ItineraryCommand) => Promise<ItineraryResult>;
  explore: (input: {
    requestId: string;
    day: string;
    destination: string;
    interests: string;
  }) => Promise<ItineraryResult>;
  onDayChange?: (day: string) => void;
  LinkComponent?: ElementType;
}) {
  const [selected, setSelected] = useState(initialDay || trip.start_date),
    [showExplore, setShowExplore] = useState(initialExplore),
    [editor, setEditor] = useState<ActivityInput | null>(null),
    [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [destination, setDestination] = useState(""),
    [interests, setInterests] = useState(""),
    [requestId, setRequestId] = useState<string | null>(null);
  const guard = useRef(false),
    titleRef = useRef<HTMLInputElement>(null),
    editorRef = useRef<HTMLFormElement>(null),
    addRef = useRef<HTMLButtonElement>(null),
    stripRef = useRef<HTMLElement>(null),
    feedback = useRef<HTMLParagraphElement>(null);
  const range = dateRange(trip, selected),
    day = range?.day || "",
    destinations = itineraryDestinations(trip, segments),
    context = destinationForDay(trip, segments, day),
    daily = dailyItinerary(trip, segments, bookings, day),
    enabled = canEdit && ready && !loadError;
  const href = (view: string) => tripSectionUrl(trip.id, view, day);
  useEffect(() => {
    const strip = stripRef.current,
      selected = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (strip && selected)
      strip.scrollLeft = Math.max(
        0,
        selected.offsetLeft - strip.clientWidth / 2 + selected.offsetWidth / 2,
      );
  }, [day]);
  const editorId = editor?.id;
  useEffect(() => {
    if (editorId) {
      titleRef.current?.focus();
      editorRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [editorId]);
  async function run(command: ItineraryCommand, close = false) {
    if (guard.current) return;
    guard.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const result = await mutate(command);
      if (result.error) {
        setError(result.error);
        requestAnimationFrame(() => feedback.current?.focus());
        return;
      }
      setMessage(result.message || "Saved.");
      if (close) {
        setEditor(null);
        requestAnimationFrame(() => addRef.current?.focus());
      }
    } catch {
      setError(
        "Your change could not be saved. Your input is still here. Check your connection and try again.",
      );
    } finally {
      setPending(false);
      guard.current = false;
    }
  }
  function changeDay(value: string) {
    if (
      editor &&
      !window.confirm(
        "Leave this unsaved activity? Your saved plans will stay unchanged.",
      )
    )
      return;
    setEditor(null);
    setSelected(value);
    setError("");
    setMessage("");
    onDayChange?.(value);
  }
  function open(item?: ItineraryActivity) {
    setReturnFocus(document.activeElement as HTMLElement);
    setError("");
    setMessage("");
    setEditor({
      id: item?.id || crypto.randomUUID(),
      revision: item?.itinerary_revision || 0,
      title: item?.title || "",
      day: item?.start_date || day,
      start: item?.local_time || "",
      end: item ? activityEnd(item) : "",
      location: item?.address || "",
      notes: item?.notes || "",
      category: (item?.activity_category as ActivityInput["category"]) || "",
      destination:
        item?.destination_location_id ||
        item?.destination_id ||
        context?.id ||
        "",
    });
  }
  function reorder(item: ItineraryActivity, offset: number) {
    const list = daily.untimed.filter(
        (s) =>
          (s.kind === "activity" || s.kind === "note") &&
          s.start_date === s.end_date &&
          !s.local_time,
      ),
      index = list.findIndex((s) => s.id === item.id);
    if (index < 0 || !list[index + offset]) return;
    [list[index], list[index + offset]] = [list[index + offset], list[index]];
    void run({
      op: "reorder",
      day,
      order: list.map((s) => ({
        id: s.id,
        revision: s.itinerary_revision || 0,
      })),
    });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const parsed = activityInput.safeParse(editor);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      feedback.current?.focus();
      return;
    }
    await run({ op: "save", input: parsed.data }, true);
  }
  async function findIdeas() {
    if (guard.current) return;
    guard.current = true;
    setPending(true);
    setError("");
    setMessage("");
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    try {
      const result = await explore({
        requestId: id,
        day,
        destination,
        interests,
      });
      if (result.error) setError(result.error);
      else {
        setMessage(result.message || "Ideas saved.");
        setRequestId(null);
      }
    } catch {
      setError(
        "The ideas request was interrupted. Retry this request to check it before starting another search.",
      );
    } finally {
      guard.current = false;
      setPending(false);
    }
  }
  const visibleIdeas = ideas.filter(
    (i) => !i.dismissed && !i.accepted_segment_id,
  );
  const instant = day
    ? new Date(localInstant(day, "12:00", trip.timezone))
    : new Date();
  const plan = duringTripPlan(trip, segments, bookings, instant);
  const rows: TimelineRow[] = plan.items.map((item) => {
    const segment = segments.find(
        (s) =>
          s.id === item.id ||
          s.id === bookings.find((b) => b.id === item.id)?.segment_id,
      ),
      booking = bookings.find((b) => b.id === item.id);
    return {
      key: item.event + item.source + item.id,
      title:
        item.event === "check-in"
          ? "Check in"
          : item.event === "check-out"
            ? "Check out"
            : item.title,
      time: item.time === "Time not set" ? "Anytime" : item.time,
      subtitle:
        item.event === "check-in" || item.event === "check-out"
          ? item.title
          : segment?.notes || item.location || "",
      kind:
        item.event === "booking" && booking
          ? simpleBookingType(booking.category).toLowerCase()
          : segment?.activity_category === "Food & Drink"
            ? "food"
            : item.event,
      href:
        item.source === "booking"
          ? href("bookings") + "&edit=" + item.id
          : undefined,
      onEdit:
        enabled && segment && ["activity", "note"].includes(segment.kind)
          ? () => open(segment)
          : undefined,
    };
  });
  const offered = visibleIdeas.filter(
    (idea) =>
      idea.source === "ai" && (!idea.context?.day || idea.context.day === day),
  );
  const suggestions = (
    <div className="suggestions">
      {offered.slice(0, 2).map((idea) => (
        <article key={idea.id}>
          <strong>{idea.title}</strong>
          {idea.note && <p>{idea.note}</p>}
          {enabled && (
            <button
              className="suggest"
              disabled={pending}
              onClick={() =>
                void run({
                  op: "add-idea",
                  id: idea.id,
                  day,
                  destination:
                    destination || idea.context?.destination_id || "",
                })
              }
            >
              + Add to today
            </button>
          )}
        </article>
      ))}
    </div>
  );
  return (
    <div className="itinerary-view trip-itinerary">
      <div className="row">
        <h1>Itinerary</h1>
        {canEdit && (
          <button
            ref={addRef}
            disabled={!enabled || pending}
            onClick={() => open()}
          >
            + Add
          </button>
        )}
      </div>
      {!range ? (
        <section>
          <p>Add trip dates to plan your days.</p>
          <LinkComponent className="link" href={href("hub") + "&panel=edit"}>
            Edit trip
          </LinkComponent>
        </section>
      ) : (
        <>
          <nav
            ref={stripRef}
            className="day-strip itinerary-days"
            aria-label="Itinerary days"
          >
            {days(trip.start_date, trip.end_date).map((d, index) => (
              <button
                type="button"
                className={d === day ? "active" : ""}
                key={d}
                disabled={pending}
                aria-label={`Day ${index + 1} · ${d}`}
                aria-current={d === day ? "date" : undefined}
                onClick={() => changeDay(d)}
              >
                <small>
                  {new Intl.DateTimeFormat("en-US", {
                    weekday: "short",
                    timeZone: "UTC",
                  }).format(new Date(d + "T12:00:00Z"))}
                </small>
                <strong>{new Date(d + "T12:00:00Z").getUTCDate()}</strong>
              </button>
            ))}
          </nav>
          <div className="row">
            <h3>
              {plan.transition ||
                plan.destination ||
                new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                }).format(new Date(day + "T12:00:00Z"))}
            </h3>
            <small>
              {plan.transition ? "Transit day" : `Day ${range.index + 1}`}
            </small>
          </div>
          <div className="card">
            {rows.length ? (
              <TripTimeline rows={rows} LinkComponent={LinkComponent} />
            ) : offered.length ? (
              <>
                <h3>No plans? No problem.</h3>
                <p className="muted">A little inspiration for today.</p>
                {suggestions}
              </>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                {day < today ? "Nothing saved for this day." : "No plans yet."}
              </p>
            )}
          </div>
          {plan.transition && offered.length > 0 && (
            <div className="card">
              <h3>If you have a little time</h3>
              <p className="muted">
                Keep your transfer first. Only if time allows.
              </p>
              {suggestions}
            </div>
          )}
          {!rows.length && canEdit && (
            <button
              className="link"
              onClick={() => setShowExplore(!showExplore)}
            >
              {showExplore ? "Close ideas" : "Find ideas"}
            </button>
          )}
          {showExplore && (
            <section aria-label="Activity suggestions">
              <h3>A little inspiration</h3>
              {!live ? (
                <p className="muted">
                  Live ideas are unavailable. Your saved ideas remain available.
                </p>
              ) : (
                <div className="form-grid">
                  <label className="field">
                    Destination
                    <select
                      value={destination}
                      onChange={(e) => {
                        setDestination(e.target.value);
                        setRequestId(null);
                      }}
                    >
                      <option value="">All saved destinations</option>
                      {destinations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Interests (optional)
                    <input
                      value={interests}
                      onChange={(e) => {
                        setInterests(e.target.value);
                        setRequestId(null);
                      }}
                    />
                  </label>
                  <button
                    disabled={!enabled || pending}
                    onClick={() => void findIdeas()}
                  >
                    {pending
                      ? "Finding ideas…"
                      : requestId
                        ? "Retry this request"
                        : "Find ideas"}
                  </button>
                </div>
              )}
              {suggestions}
            </section>
          )}
          {segments.some((s) => s.status === "idea") && (
            <details>
              <summary>Saved ideas</summary>
              {segments
                .filter((s) => s.status === "idea")
                .map((item) => (
                  <div className="line" key={item.id}>
                    <strong>{item.title}</strong>
                    {enabled && (
                      <button
                        className="link"
                        onClick={() =>
                          open({ ...item, start_date: day, end_date: day })
                        }
                      >
                        Choose day / edit
                      </button>
                    )}
                  </div>
                ))}
            </details>
          )}
          {daily.warnings.length > 0 && (
            <details className="planning-notes">
              <summary>Planning notes</summary>
              {daily.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </details>
          )}
          {(pendingBookings > 0 || daily.undatedBookings > 0) && (
            <p className="muted">
              <LinkComponent className="link" href={href("bookings")}>
                Review undated bookings
              </LinkComponent>
            </p>
          )}
        </>
      )}
      {loadError && <p role="alert">{loadError}</p>}
      {!ready && (
        <p role="status" className="muted">
          New planning tools are unavailable.{" "}
          <LinkComponent href={href("itinerary") + "&plan=new"}>
            Open saved plan editor
          </LinkComponent>
        </p>
      )}
      <p
        ref={feedback}
        tabIndex={-1}
        role={error ? "alert" : "status"}
        className={error ? "error" : "sr-only"}
      >
        {error || message}
      </p>
      {editor && (
        <BookingDrawer
          title={
            segments.some((s) => s.id === editor.id)
              ? "Edit activity"
              : "Add activity"
          }
          busy={pending}
          returnFocus={returnFocus}
          initialFocus="input[name=activity-title]"
          onClose={() => {
            if (!pending && window.confirm("Discard unsaved activity changes?"))
              setEditor(null);
          }}
        >
          <form ref={editorRef} onSubmit={save} aria-label="Activity editor">
            <label className="field">
              What are you doing?
              <input
                ref={titleRef}
                name="activity-title"
                required
                value={editor.title}
                onChange={(e) =>
                  setEditor({ ...editor, title: e.target.value })
                }
                placeholder="Activity"
              />
            </label>
            <label className="field">
              Time (optional)
              <input
                type="time"
                value={editor.start}
                onChange={(e) =>
                  setEditor({ ...editor, start: e.target.value })
                }
              />
            </label>
            <label className="field">
              Note (optional)
              <input
                value={editor.notes}
                onChange={(e) =>
                  setEditor({ ...editor, notes: e.target.value })
                }
              />
            </label>
            <details>
              <summary>More details</summary>
              <div className="form-grid">
                <label className="field">
                  Date
                  <input
                    type="date"
                    required
                    min={trip.start_date}
                    max={trip.end_date}
                    value={editor.day}
                    onChange={(e) =>
                      setEditor({ ...editor, day: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  End time
                  <input
                    type="time"
                    value={editor.end}
                    onChange={(e) =>
                      setEditor({ ...editor, end: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  Category
                  <select
                    value={editor.category}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        category: e.target.value as ActivityInput["category"],
                      })
                    }
                  >
                    <option value="">No category</option>
                    {activityCategories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Destination
                  <select
                    value={editor.destination}
                    onChange={(e) =>
                      setEditor({ ...editor, destination: e.target.value })
                    }
                  >
                    <option value="">No destination association</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Location
                  <input
                    value={editor.location}
                    onChange={(e) =>
                      setEditor({ ...editor, location: e.target.value })
                    }
                  />
                </label>
              </div>
              {bookings
                .filter((b) => b.segment_id === editor.id)
                .map((b) => (
                  <div className="row" key={b.id}>
                    <LinkComponent
                      className="link"
                      href={href("bookings") + "&edit=" + b.id}
                    >
                      {b.title}
                    </LinkComponent>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void run({ op: "unlink", id: b.id, segment: editor.id })
                      }
                    >
                      Unlink
                    </button>
                  </div>
                ))}
              {segments.find((s) => s.id === editor.id && !s.local_time) && (
                <div className="actions">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      const item = segments.find((s) => s.id === editor.id);
                      if (item) reorder(item, -1);
                    }}
                  >
                    Move earlier
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      const item = segments.find((s) => s.id === editor.id);
                      if (item) reorder(item, 1);
                    }}
                  >
                    Move later
                  </button>
                </div>
              )}
              {segments.find((s) => s.id === editor.id) && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    void run({
                      op: "complete",
                      id: editor.id,
                      revision: editor.revision,
                    })
                  }
                >
                  {segments.find((s) => s.id === editor.id)?.completed_at
                    ? "Mark incomplete"
                    : "Mark completed"}
                </button>
              )}
            </details>
            <div className="form-actions">
              {segments.some((s) => s.id === editor.id) && (
                <button
                  type="button"
                  className="danger"
                  disabled={pending}
                  onClick={() => {
                    if (window.confirm("Remove this saved plan?"))
                      void run(
                        {
                          op: "delete",
                          id: editor.id,
                          revision: editor.revision,
                        },
                        true,
                      );
                  }}
                >
                  Remove
                </button>
              )}
              <button disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </BookingDrawer>
      )}
    </div>
  );
}
