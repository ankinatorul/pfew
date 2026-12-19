"use client";
import { ArrowLeft } from "lucide-react";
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

export function CreationProgress({ step = 1 }: { step?: number }) {
  return (
    <div className="stepbar" aria-label="Create trip progress">
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={n <= step ? "active" : ""}
          aria-current={n === step ? "step" : undefined}
        >
          <span className="sr-only">Step {n}</span>
        </span>
      ))}
    </div>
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
  if (!hydrated) return <p role="status">Opening your trip basics…</p>;
  return <TripBasicsFields {...props} />;
}
function TripBasicsFields({
  userId,
  initialScreen = 1,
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
  const [screen, setScreen] = useState<1 | 2>(initialScreen);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const errorId = useId();
  const running = useRef(false);
  const destinationNodes = useRef(new Map<string, HTMLDivElement>());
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
  function change(next: LocalTripBasics) {
    const updated = { ...next, updated_at: new Date().toISOString() };
    setValue(updated);
    setError("");
    setInvalidFields([]);
    setStorageError(!writeLocalBasics(userId, updated));
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current) return;
    const input = {
      name: value.name,
      start_date: value.start_date,
      end_date: value.end_date,
      destinations: value.rows.map((row) => row.location).filter(Boolean),
    };
    const parsed = tripBasicsSchema.safeParse(input);
    if (screen === 1) {
      const issues = parsed.success
        ? []
        : parsed.error.issues.filter(
            (issue) => issue.path[0] !== "destinations",
          );
      if (issues.length) {
        setError(issues[0].message);
        return;
      }
      setError("");
      setScreen(2);
      return;
    }
    if (!navigator.onLine) {
      setError("You’re offline. Your inputs are still saved in this browser.");
      return;
    }
    if (value.rows.some((row) => !row.location)) {
      setInvalidFields(["destinations"]);
      setError("Choose a destination from the search results.");
      return;
    }
    if (!parsed.success) {
      setInvalidFields(
        parsed.error.issues.map((issue) => String(issue.path[0])),
      );
      setError(parsed.error.issues[0].message);
      return;
    }
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await save(id, revision, parsed.data);
      if ("error" in result) setError(result.error);
      else {
        writeLocalBasics(userId, {
          ...value,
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
  return (
    <div className="create-content">
      <div className="row">
        {screen === 1 ? (
          <h1 ref={headingRef} tabIndex={-1}>
            Create a trip
          </h1>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() => {
              setScreen(1);
              setError("");
            }}
          >
            ← Back
          </button>
        )}
        <small>Step {screen} of 3</small>
      </div>
      <CreationProgress step={screen} />
      <section>
        <h2>{screen === 1 ? "Trip basics" : "Destinations"}</h2>
        <form
          className={screen === 1 ? "form-grid" : ""}
          noValidate
          aria-busy={busy}
          onSubmit={submit}
        >
          {screen === 1 ? (
            <>
              <label className="field full">
                Trip name
                <input
                  type="text"
                  name="name"
                  required
                  maxLength={120}
                  value={value.name}
                  placeholder="Tropical holiday"
                  onChange={(e) => change({ ...value, name: e.target.value })}
                />
              </label>
              <label className="field">
                Start date
                <input
                  type="date"
                  name="start_date"
                  required
                  value={value.start_date}
                  onChange={(e) =>
                    change({ ...value, start_date: e.target.value })
                  }
                />
              </label>
              <label className="field">
                End date
                <input
                  type="date"
                  name="end_date"
                  required
                  min={value.start_date || undefined}
                  value={value.end_date}
                  onChange={(e) =>
                    change({ ...value, end_date: e.target.value })
                  }
                />
              </label>
              <button
                className="field full"
                style={{ display: "block", textAlign: "center" }}
                disabled={busy}
              >
                Continue
              </button>
            </>
          ) : (
            <>
              <div className="create-stops">
                {value.rows.map((row, index) => (
                  <div
                    className="stop-row"
                    key={row.key}
                    ref={(node) => {
                      if (node) destinationNodes.current.set(row.key, node);
                      else destinationNodes.current.delete(row.key);
                    }}
                  >
                    <div className="stop-input">
                      <LocationPicker
                        label={
                          value.rows.length === 1
                            ? "Destination"
                            : `Destination ${index + 1}`
                        }
                        compact
                        name={`destination_${row.key}`}
                        scope="destination"
                        invalid={
                          invalidFields.includes("destinations") &&
                          !row.location
                        }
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
                    <button
                      type="button"
                      className="secondary"
                      aria-label={`Remove destination ${index + 1}`}
                      onClick={() => {
                        if (value.rows.length === 1)
                          change({
                            ...value,
                            rows: [{ ...row, query: "", location: null }],
                          });
                        else
                          change({
                            ...value,
                            rows: value.rows.filter(
                              (item) => item.key !== row.key,
                            ),
                          });
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="secondary"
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
                + Add destination
              </button>
              <div style={{ marginTop: 20 }}>
                <button disabled={busy || !ready || changedElsewhere}>
                  {busy ? "Saving…" : "Continue"}
                </button>
              </div>
            </>
          )}
          {error && (
            <p
              id={errorId}
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="field full"
            >
              {error}
            </p>
          )}
        </form>
      </section>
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
    </div>
  );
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
      <CreationBack />
      <CreationProgress />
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
              Private draft · Step {draft.draft_step} of 3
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
            <span className="eyebrow">In this browser · Step 1 of 3</span>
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
