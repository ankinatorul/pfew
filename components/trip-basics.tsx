"use client";
import { ArrowLeft, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  localBasicsList,
  parseLocalBasics,
  readLocalBasics,
  subscribeLocalBasics,
  writeLocalBasics,
  type LocalTripBasics,
} from "../lib/trip-draft-cache";
import {
  draftBasics,
  tripBasicsSchema,
  type DraftSaveResult,
  type PrivateDraft,
} from "../lib/trip-drafts";
import { useCreationFocus } from "../lib/use-creation-focus";
import { LocationPicker } from "./location-picker";
import { PageSkeleton } from "./page-skeleton";

export function CreationBack({
  onClick,
  href = "/trips",
  label = "Back to My Trips",
  disabled = false,
}: {
  onClick?: () => void;
  href?: string;
  label?: string;
  disabled?: boolean;
}) {
  return onClick ? (
    <button
      type="button"
      className="creation-back"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <ArrowLeft size={20} aria-hidden="true" />
    </button>
  ) : (
    <a className="creation-back" href={href} aria-label={label}>
      <ArrowLeft size={20} aria-hidden="true" />
    </a>
  );
}

const creationSteps = ["Trip", "Bookings"];
export function CreationProgress({ step = 1 }: { step?: number }) {
  return (
    <ol className="create-steps" aria-label="Create trip progress">
      {creationSteps.map((label, index) => (
        <li
          key={label}
          className={index + 1 <= step ? "active" : ""}
          aria-current={index + 1 === step ? "step" : undefined}
        >
          <span className="create-step-dot" aria-hidden="true">
            {index + 1}
          </span>
          {label}
          {index === 1 && <small> · optional</small>}
        </li>
      ))}
    </ol>
  );
}

export function TripBasicsForm(props: {
  userId: string;
  initialScreen?: 1 | 2;
  id: string;
  draft?: PrivateDraft;
  ready: boolean;
  save: (
    id: string,
    revision: number,
    input: unknown,
  ) => Promise<DraftSaveResult>;
  onSaved: (draft: PrivateDraft) => void;
}) {
  const hydrated = useSyncExternalStore(
    subscribeLocalBasics,
    () => true,
    () => false,
  );
  if (!hydrated) return <PageSkeleton label="Opening your new trip" />;
  return <TripBasicsFields {...props} />;
}
function TripBasicsFields({
  userId,
  id,
  draft,
  ready,
  save,
  onSaved,
}: Parameters<typeof TripBasicsForm>[0]) {
  const initial = draft ? draftBasics(draft) : null;
  const localText = useSyncExternalStore(
    subscribeLocalBasics,
    () => readLocalBasics(userId, id),
    () => null,
  );
  const cached = parseLocalBasics(localText);
  const revision = draft?.draft_revision || 0;
  const [value, setValue] = useState<LocalTripBasics>(() =>
    cached && cached.revision === revision
      ? cached
      : {
          id,
          revision,
          name: initial?.name || "",
          start_date: initial?.start_date || "",
          end_date: initial?.end_date || "",
          updated_at: new Date().toISOString(),
          rows: initial?.destinations.map((location, index) => ({
            key: id + ":" + index,
            query: location.label,
            location,
          })) || [{ key: id + ":0", query: "", location: null }],
        },
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const errorId = useId();
  const running = useRef(false);
  const destinationNodes = useRef(new Map<string, HTMLLIElement>());
  const pendingDestination = useRef<string | null>(null);
  const { headingRef, errorRef } = useCreationFocus("basics", error, busy);
  useEffect(() => {
    if (!pendingDestination.current) return;
    destinationNodes.current
      .get(pendingDestination.current)
      ?.querySelector<HTMLInputElement>('[role="combobox"]')
      ?.focus();
    pendingDestination.current = null;
  }, [value.rows]);
  const changedElsewhere = Boolean(cached && cached.revision > revision);
  const suggested = suggestedTripName(value.rows),
    nights = tripNights(value.start_date, value.end_date);
  function change(next: LocalTripBasics) {
    const updated = { ...next, updated_at: new Date().toISOString() };
    setValue(updated);
    setError("");
    setInvalidFields([]);
    setStorageError(!writeLocalBasics(userId, updated));
  }
  function fail(message: string, fields: string[]) {
    setInvalidFields(fields);
    setError(message);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current) return;
    if (value.rows.every((row) => !row.location && !row.query.trim()))
      return fail("Choose where you’re going.", ["destinations"]);
    if (value.rows.some((row) => !row.location))
      return fail("Pick each destination from the search results.", [
        "destinations",
      ]);
    const name = value.name.trim() || suggested;
    const parsed = tripBasicsSchema.safeParse({
      name,
      start_date: value.start_date,
      end_date: value.end_date,
      destinations: value.rows.map((row) => row.location).filter(Boolean),
    });
    if (!parsed.success)
      return fail(
        parsed.error.issues[0].message,
        parsed.error.issues.map((issue) => String(issue.path[0])),
      );
    if (!navigator.onLine)
      return fail(
        "You’re offline. Your inputs are still saved in this browser.",
        [],
      );
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await save(id, revision, parsed.data);
      if ("error" in result) setError(result.error);
      else {
        writeLocalBasics(userId, {
          ...value,
          name,
          revision: result.draft.draft_revision,
        });
        onSaved(result.draft);
      }
    } catch {
      setError("Couldn’t save. Your inputs are still here.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const invalid = (field: string) => invalidFields.includes(field) || undefined;
  return (
    <div className="create-content create-flow">
      <div className="create-top">
        <CreationProgress step={1} />
      </div>
      <div className="create-intro">
        <h1 ref={headingRef} tabIndex={-1}>
          Plan a new trip
        </h1>
        <p>Where and when is all it takes. Bookings are optional.</p>
      </div>
      <form
        className="create-form"
        noValidate
        aria-busy={busy}
        onSubmit={submit}
      >
        <section className="create-block" aria-labelledby={id + "-where"}>
          <h2 id={id + "-where"}>Where to?</h2>
          <ol className="create-stops">
            {value.rows.map((row, index) => (
              <li
                className="stop-row"
                key={row.key}
                ref={(node) => {
                  if (node) destinationNodes.current.set(row.key, node);
                  else destinationNodes.current.delete(row.key);
                }}
              >
                <span className="stop-dot" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="stop-input">
                  <LocationPicker
                    label={
                      value.rows.length === 1
                        ? "Destination"
                        : `Destination ${index + 1}`
                    }
                    compact
                    placeholder={
                      index === 0 ? "Search a city or country" : "Next stop"
                    }
                    name={`destination_${row.key}`}
                    scope="destination"
                    invalid={invalid("destinations") && !row.location}
                    errorDescriptionId={errorId}
                    required
                    initialId={row.location?.id}
                    initialLabel={row.query}
                    onQueryChange={(query) =>
                      change({
                        ...value,
                        rows: value.rows.map((item) =>
                          item.key === row.key
                            ? { ...item, query, location: null }
                            : item,
                        ),
                      })
                    }
                    onResolved={(location) => {
                      if (location)
                        change({
                          ...value,
                          rows: value.rows.map((item) =>
                            item.key === row.key
                              ? { ...item, location, query: location.label }
                              : item,
                          ),
                        });
                    }}
                  />
                </div>
                {value.rows.length > 1 && (
                  <button
                    type="button"
                    className="stop-remove"
                    aria-label={`Remove destination ${index + 1}`}
                    onClick={() =>
                      change({
                        ...value,
                        rows: value.rows.filter((item) => item.key !== row.key),
                      })
                    }
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="create-add-stop"
            disabled={value.rows.length >= 32}
            onClick={() => {
              const key = crypto.randomUUID();
              pendingDestination.current = key;
              change({
                ...value,
                rows: [...value.rows, { key, query: "", location: null }],
              });
            }}
          >
            + Add another stop
          </button>
        </section>
        <section className="create-block" aria-labelledby={id + "-when"}>
          <h2 id={id + "-when"}>When?</h2>
          <div className="create-dates">
            <label className="field">
              Start date
              <input
                type="date"
                name="start_date"
                required
                aria-invalid={invalid("start_date")}
                value={value.start_date}
                onChange={(e) =>
                  change({
                    ...value,
                    start_date: e.target.value,
                    // Keep the range valid when the start moves past the end.
                    end_date:
                      value.end_date && e.target.value > value.end_date
                        ? ""
                        : value.end_date,
                  })
                }
              />
            </label>
            <label className="field">
              End date
              <input
                type="date"
                name="end_date"
                required
                aria-invalid={invalid("end_date")}
                min={value.start_date || undefined}
                value={value.end_date}
                onChange={(e) => change({ ...value, end_date: e.target.value })}
              />
            </label>
          </div>
          {nights !== null && (
            <p className="create-hint" role="status">
              {nights === 0
                ? "A day trip"
                : `${nights} ${nights === 1 ? "night" : "nights"}`}
            </p>
          )}
        </section>
        <section className="create-block">
          <label className="field">
            <span>
              Trip name <small>optional</small>
            </span>
            <input
              type="text"
              name="name"
              maxLength={120}
              aria-invalid={invalid("name")}
              value={value.name}
              placeholder={suggested || "e.g. Summer in Japan"}
              onChange={(e) => change({ ...value, name: e.target.value })}
            />
          </label>
        </section>
        {error && (
          <p
            id={errorId}
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="create-error"
          >
            {error}
          </p>
        )}
        {!ready && (
          <p role="status" className="muted">
            Saving is unavailable right now.
          </p>
        )}
        {storageError && (
          <p role="status" className="muted">
            Browser storage is unavailable. Keep this page open until saved.
          </p>
        )}
        {changedElsewhere && (
          <p role="alert">
            A newer version was saved in another tab. Reload before continuing.
          </p>
        )}
        <div className="create-cta">
          <button
            className="create-next"
            disabled={busy || !ready || changedElsewhere}
          >
            {busy ? "Saving…" : "Continue"}
          </button>
        </div>
      </form>
    </div>
  );
}

// "Trip to Lisbon", "Bangkok & Chiang Mai", "Rome, Florence & more".
export function suggestedTripName(rows: LocalTripBasics["rows"]) {
  const places = [
    ...new Set(
      rows
        .map((row) => row.location?.city || row.location?.label.split(",")[0])
        .filter((place): place is string => !!place?.trim()),
    ),
  ];
  if (!places.length) return "";
  if (places.length === 1) return `Trip to ${places[0]}`;
  if (places.length === 2) return `${places[0]} & ${places[1]}`;
  return `${places[0]}, ${places[1]} & more`;
}

function tripNights(start: string, end: string) {
  if (!start || !end || end < start) return null;
  const nights = Math.round(
    (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) /
      86_400_000,
  );
  return Number.isFinite(nights) ? nights : null;
}

export function DraftChoices({
  userId,
  drafts,
  newId,
}: {
  userId: string;
  drafts: PrivateDraft[];
  newId: string;
}) {
  const { headingRef } = useCreationFocus("draft-recovery");
  const text = useSyncExternalStore(
    subscribeLocalBasics,
    () => localBasicsList(userId),
    () => "[]",
  );
  const local = (JSON.parse(text) as LocalTripBasics[]).filter(
    (item) => !drafts.some((draft) => draft.id === item.id),
  );
  return (
    <section className="create-trip">
      <div className="create-top">
        <CreationBack />
      </div>
      <div className="create-intro">
        <h1 ref={headingRef} tabIndex={-1}>
          Pick up where you left off?
        </h1>
        <p>
          Your drafts stay private. Choose one to continue, or start something
          new.
        </p>
      </div>
      <div className="create-draft-list">
        {drafts.map((draft) => (
          <article className="create-card" key={draft.id}>
            <span className="eyebrow">
              Private draft ·{" "}
              {draft.draft_step >= 2 ? "Bookings next" : "Trip details"}
            </span>
            <h2>{draft.name}</h2>
            <p>
              {draft.draft_data.destinations
                .map((location) => location.label)
                .join(" → ")}
            </p>
            <p className="muted">
              Last edited {new Date(draft.updated_at).toLocaleString()}
            </p>
            <a
              className="button secondary"
              href={`/trips/new?draft=${draft.id}`}
            >
              Resume {draft.name}
            </a>
          </article>
        ))}
        {local.map((item) => (
          <article className="create-card" key={item.id}>
            <span className="eyebrow">
              Only in this browser · Not saved yet
            </span>
            <h2>{item.name || "Your new adventure"}</h2>
            <p>
              {item.rows
                .map((row) => row.query)
                .filter(Boolean)
                .join(" → ") || "Destinations still to choose"}
            </p>
            <p className="muted">
              Last edited {new Date(item.updated_at).toLocaleString()}
            </p>
            <a className="button secondary" href={`/trips/new?new=${item.id}`}>
              Resume {item.name || "trip basics"}
            </a>
          </article>
        ))}
      </div>
      <a className="button primary" href={`/trips/new?new=${newId}`}>
        Start a new trip
      </a>
    </section>
  );
}
