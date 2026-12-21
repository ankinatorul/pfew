"use client";
import {
  useEffect,
  useRef,
  useState,
  type ElementType,
  type FormEvent,
} from "react";
import { days, type Trip } from "../lib/domain";
import type { Booking } from "../lib/essentials";
import type { ItineraryDay } from "../lib/itinerary-day";
import {
  activityInput,
  type ActivityInput,
  type ItineraryActivity,
  type ItineraryCommand,
  type ItineraryIdea,
  type ItineraryResult,
} from "../lib/itinerary-input";
import { simpleBookingType } from "../lib/simple-booking";
import { tripSectionUrl } from "../lib/trip-navigation";
import { PlanDrawer } from "./plan-drawer";
import { BookingQuickEdit } from "./booking-quick-edit";
import { DayTodos, TonightStay } from "./day-todos";
import type { ManagedBooking, MoneyResult } from "../lib/booking-budget";
import type { DayTodo } from "../lib/itinerary-day";
import { TripTimeline, type TimelineRow } from "./trip-timeline";
export type ItineraryProps = {
  trip: Trip;
  segments: ItineraryActivity[];
  bookings: Booking[];
  ideas: ItineraryIdea[];
  // Derived on the server (lib/itinerary-day) for the selected day.
  dayData: ItineraryDay;
  initialDay?: string;
  initialExplore?: boolean;
  canEdit: boolean;
  ready: boolean;
  live: boolean;
  pendingBookings: number;
  paymentDueReady?: boolean;
  loadError?: string;
  today: string;
};
export function ItineraryView({
  trip,
  segments,
  bookings,
  ideas,
  dayData,
  initialDay,
  initialExplore = false,
  canEdit,
  ready,
  live,
  pendingBookings,
  loadError,
  mutate,
  explore,
  onDayChange,
  paymentDueReady = false,
  saveBooking,
  removeBooking,
  LinkComponent = "a",
}: ItineraryProps & {
  // When provided, bookings open in an editor drawer on this screen.
  saveBooking?: (form: FormData) => Promise<MoneyResult>;
  removeBooking?: (booking: ManagedBooking) => Promise<MoneyResult>;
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
  const [selected, setSelected] = useState(
      dayData.day || initialDay || trip.start_date,
    ),
    [showExplore, setShowExplore] = useState(initialExplore),
    [editor, setEditor] = useState<ActivityInput | null>(null),
    [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [destination, setDestination] = useState(""),
    [interests, setInterests] = useState(""),
    [requestId, setRequestId] = useState<string | null>(null),
    [editingBooking, setEditingBooking] = useState<string | null>(null);
  const guard = useRef(false),
    titleRef = useRef<HTMLInputElement>(null),
    editorRef = useRef<HTMLFormElement>(null),
    addRef = useRef<HTMLButtonElement>(null),
    stripRef = useRef<HTMLElement>(null),
    feedback = useRef<HTMLParagraphElement>(null);
  const { range, day, destinations, context, daily, plan, todos, tonight } =
      dayData,
    // A newly chosen day stays highlighted while the server renders it.
    loadingDay = !!range && selected !== day,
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
  }, [selected]);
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
      end: item ? dayData.activityEnds[item.id] || "" : "",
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
  function fail(message: string) {
    setMessage("");
    setError(message);
    requestAnimationFrame(() => feedback.current?.focus());
    return false;
  }
  async function quick(command: ItineraryCommand) {
    setError("");
    try {
      const result = await mutate(command);
      return result.error ? fail(result.error) : true;
    } catch {
      return fail(
        "Your change could not be saved. Check your connection and try again.",
      );
    }
  }
  const addTodo = (id: string, title: string) =>
    quick({
      op: "save",
      input: {
        id,
        revision: 0,
        title,
        day,
        start: "",
        end: "",
        location: "",
        notes: "",
        category: "",
        destination: context?.id || "",
      },
    });
  const toggleTodo = (todo: DayTodo) =>
    quick({ op: "complete", id: todo.id, revision: todo.revision });
  function removeTodo(todo: DayTodo) {
    if (window.confirm(`Remove “${todo.title}”?`))
      void quick({ op: "delete", id: todo.id, revision: todo.revision });
  }
  const todoIds = new Set(todos.map((t) => t.id));
  const bookingEditable = enabled && !!saveBooking && !!removeBooking;
  const openBooking = bookingEditable
    ? (id: string) => {
        if (bookings.some((b) => b.id === id)) setEditingBooking(id);
      }
    : undefined;
  const editedBooking = bookings.find((b) => b.id === editingBooking);
  const visibleIdeas = ideas.filter(
    (i) => !i.dismissed && !i.accepted_segment_id,
  );
  const rows: TimelineRow[] = plan.items
    .filter((item) => !(item.source === "segment" && todoIds.has(item.id)))
    .map((item) => {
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
          item.source === "booking" && !openBooking
            ? href("bookings") + "&edit=" + item.id
            : undefined,
        onEdit:
          item.source === "booking" && openBooking
            ? () => openBooking(item.id)
            : enabled && segment && ["activity", "note"].includes(segment.kind)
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
                className={d === selected ? "active" : ""}
                key={d}
                disabled={pending}
                aria-label={`Day ${index + 1} · ${d}`}
                aria-current={d === selected ? "date" : undefined}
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
              {plan.transition
                ? "Transit day"
                : `Day ${range.index + 1}${rows.length ? "" : " · Free day"}`}
            </small>
          </div>
          <TonightStay
            tonight={tonight}
            canEdit={canEdit}
            addHref={href("bookings") + "&category=accommodation&edit=new"}
            bookingHref={(id) => href("bookings") + "&edit=" + id}
            onOpen={openBooking}
            LinkComponent={LinkComponent}
          />
          {/* Schedule and to-dos sit side by side when there is room. */}
          <div className="day-board">
            {(rows.length > 0 || offered.length > 0) && (
              <div className="card" aria-busy={loadingDay || undefined}>
                {rows.length ? (
                  <TripTimeline rows={rows} LinkComponent={LinkComponent} />
                ) : offered.length ? (
                  <>
                    <h3>No plans? No problem.</h3>
                    <p className="muted">A little inspiration for today.</p>
                    {suggestions}
                  </>
                ) : null}
              </div>
            )}
            <DayTodos
              key={day}
              todos={todos}
              day={day}
              canAdd={enabled}
              onAdd={addTodo}
              onToggle={toggleTodo}
              onRemove={removeTodo}
              onOpen={(id) => {
                const segment = segments.find((s) => s.id === id);
                if (segment) open(segment);
              }}
            />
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
      {editedBooking && saveBooking && removeBooking && (
        <BookingQuickEdit
          key={editedBooking.id}
          trip={trip}
          segments={segments}
          booking={editedBooking}
          paymentDueReady={paymentDueReady}
          save={saveBooking}
          remove={removeBooking}
          onClose={() => setEditingBooking(null)}
          fullHref={href("bookings") + "&edit=" + editedBooking.id}
          LinkComponent={LinkComponent}
        />
      )}
      {editor && (
        <PlanDrawer
          key={editor.id}
          trip={trip}
          editor={editor}
          setEditor={setEditor}
          isNew={!segments.some((s) => s.id === editor.id)}
          destinations={destinations}
          pending={pending}
          error={error}
          returnFocus={returnFocus}
          titleRef={titleRef}
          formRef={editorRef}
          flight={
            bookingEditable && saveBooking
              ? {
                  timezone: context?.timezone || trip.timezone,
                  paymentDueReady,
                  save: saveBooking,
                }
              : undefined
          }
          onSave={save}
          onClose={() => {
            setEditor(null);
            setError("");
          }}
        >
          {segments.some((s) => s.id === editor.id) && (
            <div className="plan-edit-actions">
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
            </div>
          )}
        </PlanDrawer>
      )}
    </div>
  );
}
