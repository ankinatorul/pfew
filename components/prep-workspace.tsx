"use client";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { changePersonalPrep } from "../app/personal-prep-actions";
import type { Trip } from "../lib/domain";
import {
  packingExtras,
  type PersonalPackingItem,
  type PersonalPrepCommand,
  type PersonalReminder,
  type PrepResult,
  type PrepSnapshot,
} from "../lib/personal-prep";
import { normalizedTitle } from "../lib/readiness";
import { dueLabel, visiblePrep, type PrepSuggestion } from "../lib/smart-prep";
import { PrepChecklist } from "./prep-checklist";
import { BookingDrawer } from "./booking-drawer";
import { PrepNavigation } from "./prep-navigation";

export type PrepWorkspaceProps = {
  preview?: boolean;
  trip: Trip;
  snapshot: PrepSnapshot;
  ready: boolean;
  suggestions: PrepSuggestion[];
  today: string;
  tab: "before" | "packing";
  legacy?: ReactNode;
  loadError?: string;
  mutate?: (
    revision: number,
    command: PersonalPrepCommand,
  ) => Promise<PrepResult>;
};
export function PrepWorkspace({
  trip,
  preview = false,
  snapshot,
  ready,
  suggestions,
  today,
  tab,
  legacy,
  loadError,
  mutate,
}: PrepWorkspaceProps) {
  const [saved, setSaved] = useState(snapshot);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    initialized = useRef(false);
  const [itemEdit, setItemEdit] = useState<PersonalPackingItem | null>(null);
  const [reminderEdit, setReminderEdit] = useState<PersonalReminder | null>(
    null,
  );
  const [categoryEditor, setCategoryEditor] = useState(false);
  const [extras, setExtras] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const itemForm = useRef<HTMLFormElement>(null);
  const reminderForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (reminderEdit) reminderForm.current?.querySelector("input")?.focus();
  }, [reminderEdit]);
  const save = useCallback(
    async (command: PersonalPrepCommand) => {
      if (lock.current || !ready) return false;
      lock.current = true;
      setBusy(true);
      setError("");
      setAnnouncement("");
      try {
        const result = await (mutate
          ? mutate(saved.revision, command)
          : changePersonalPrep(trip.id, saved.revision, command));
        if (result.error || !result.snapshot) {
          setError(result.error || "Couldn’t save. Try again.");
          return false;
        }
        setSaved(result.snapshot);
        setAnnouncement("Saved.");
        return true;
      } catch {
        setError(
          "Couldn’t save. Your input is still here; reconnect and retry.",
        );
        return false;
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [ready, mutate, saved.revision, trip.id],
  );
  useEffect(() => {
    if (
      tab === "packing" &&
      ready &&
      !saved.state.initialized &&
      !initialized.current
    ) {
      initialized.current = true;
      void save({ op: "initialize" });
    }
  }, [tab, ready, saved.state.initialized, save]);
  const state = saved.state;
  const visible = visiblePrep(suggestions, state).sort((a, b) =>
    (a.due || "9999").localeCompare(b.due || "9999"),
  );
  const hidden = suggestions.filter(
    (s) => !visible.some((v) => v.key === s.key),
  );
  const offered = packingExtras(trip).filter(
    (e) =>
      !state.items.some(
        (i) => normalizedTitle(i.title) === normalizedTitle(e.title),
      ),
  );
  const packed = state.items.filter((i) => i.packed).length;
  const disabled = busy || !ready;
  async function submitReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      data = new FormData(form);
    if (
      await save({
        op: "reminder",
        reminder: {
          id: reminderEdit?.id || crypto.randomUUID(),
          title: String(data.get("title") || ""),
          due: String(data.get("due") || "") || null,
          done: reminderEdit?.done || false,
        },
      })
    ) {
      form.reset();
      setReminderEdit(null);
    }
  }
  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      data = new FormData(form);
    if (
      await save({
        op: "item",
        item: {
          id: itemEdit?.id || crypto.randomUUID(),
          title: String(data.get("title") || ""),
          category: String(data.get("category")),
          packed: itemEdit?.packed || false,
        },
      })
    ) {
      form.reset();
      setItemEdit(null);
    }
  }
  const completed = suggestions.filter((s) =>
    state.decisions.some(
      (d) =>
        d.key === s.key &&
        d.evidence === s.evidence &&
        d.status === "completed",
    ),
  );
  const checks = [...visible, ...completed];
  function decision(s: PrepSuggestion, done: boolean) {
    return save(
      done
        ? {
            op: "decision",
            decision: { key: s.key, evidence: s.evidence, status: "completed" },
          }
        : { op: "restore", key: s.key },
    );
  }
  const checklist = (compact = false) => (
    <PrepChecklist
      items={checks}
      completed={completed}
      compact={compact}
      disabled={disabled}
      today={today}
      onToggle={(s, done) => {
        void decision(s, done);
      }}
      onDismiss={(s) => {
        void save({
          op: "decision",
          decision: { key: s.key, evidence: s.evidence, status: "dismissed" },
        });
      }}
    />
  );
  if (preview)
    return (
      <section className="prep-preview">
        <div className="row">
          <h3>Before you go</h3>
          <Link className="link" href={`/trips/${trip.id}?view=prep`}>
            See more →
          </Link>
        </div>
        {ready && !loadError ? (
          checklist(true)
        ) : (
          <p role="status" className="muted">
            {loadError || "Personal Prep is unavailable right now."}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    );
  return (
    <div className="prep-workspace">
      <h1>Prep</h1>
      <PrepNavigation
        tripId={trip.id}
        view={tab === "packing" ? "packing" : "checklist"}
        LinkComponent={Link}
      />
      {(!ready || loadError) && (
        <p role="status" className="muted">
          {loadError || "Personal Prep is unavailable right now."}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <span className="sr-only" role="status">
        {busy ? "Saving…" : announcement}
      </span>
      {tab === "before" ? (
        <>
          <section>
            <h3>Worth checking</h3>
            {checklist()}{" "}
            {!!hidden.filter((s) => !completed.includes(s)).length && (
              <details className="restore-choices">
                <summary>Restore dismissed</summary>
                {hidden
                  .filter((s) => !completed.includes(s))
                  .map((s) => (
                    <div className="row" key={s.key}>
                      <span>{s.title}</span>
                      <button
                        type="button"
                        className="link"
                        disabled={disabled}
                        aria-label={`Restore ${s.title}`}
                        onClick={() => void save({ op: "restore", key: s.key })}
                      >
                        Restore
                      </button>
                    </div>
                  ))}
              </details>
            )}
          </section>
          <section>
            <h3>My reminders</h3>
            {state.reminders.map((r) => (
              <div
                className={"checkline" + (r.done ? " done" : "")}
                id={`reminder-${r.id}`}
                key={r.id}
              >
                <input
                  type="checkbox"
                  aria-label={r.title}
                  checked={r.done}
                  disabled={disabled}
                  onChange={() =>
                    void save({
                      op: "reminder",
                      reminder: { ...r, done: !r.done },
                    })
                  }
                />
                <span>
                  <button
                    className="reminder-name"
                    type="button"
                    onClick={() => setReminderEdit(r)}
                  >
                    {r.title}
                  </button>
                  {r.due && <small>{dueLabel(r.due, today)}</small>}
                </span>
                <button
                  className="secondary"
                  type="button"
                  aria-label={`Remove ${r.title}`}
                  disabled={disabled}
                  onClick={() => void save({ op: "remove-reminder", id: r.id })}
                >
                  ×
                </button>
              </div>
            ))}
            <form
              className="row"
              style={{ marginTop: 12 }}
              ref={reminderForm}
              key={reminderEdit?.id || "new"}
              onSubmit={submitReminder}
            >
              <input
                aria-label="Reminder"
                type="text"
                name="title"
                placeholder="Add a reminder"
                required
                defaultValue={reminderEdit?.title || ""}
                disabled={disabled}
              />
              {reminderEdit && (
                <input
                  type="date"
                  aria-label="Reminder due date"
                  name="due"
                  defaultValue={reminderEdit.due || ""}
                />
              )}
              <button disabled={disabled}>
                {reminderEdit ? "Save" : "Add"}
              </button>
              {reminderEdit && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setReminderEdit(null)}
                >
                  Cancel
                </button>
              )}
            </form>
          </section>
        </>
      ) : (
        <>
          <section className="lime">
            <h2>
              {packed} / {state.items.length} packed
            </h2>
            <progress
              className="progress-bar"
              aria-label="Packing progress"
              value={packed}
              max={state.items.length || 1}
            />
          </section>
          {!!offered.length && (
            <section>
              <h3>Suggested extras</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save({ op: "extras", keys: extras }).then((ok) => {
                    if (ok) setExtras([]);
                  });
                }}
              >
                <div className="extra-items">
                  {offered.map((item) => (
                    <label key={item.key}>
                      <input
                        type="checkbox"
                        checked={extras.includes(item.key)}
                        disabled={disabled}
                        onChange={(e) =>
                          setExtras((v) =>
                            e.target.checked
                              ? [...v, item.key]
                              : v.filter((k) => k !== item.key),
                          )
                        }
                      />{" "}
                      {item.title}
                    </label>
                  ))}
                </div>
                <button
                  style={{ marginTop: 10 }}
                  disabled={disabled || !extras.length}
                >
                  Add selected
                </button>
              </form>
            </section>
          )}
          <form
            ref={itemForm}
            className="row wrap"
            style={{ marginBottom: 16 }}
            onSubmit={submitItem}
          >
            <input
              style={{ flex: 1, minWidth: 120 }}
              type="text"
              name="title"
              aria-label="Packing item"
              placeholder="Add packing item"
              required
              disabled={disabled}
            />
            <select
              name="category"
              onChange={(e) => {
                if (e.target.value === "__new") {
                  e.target.value = state.categories[0];
                  setCategoryEditor(true);
                }
              }}
              aria-label="Category"
              style={{
                maxWidth: 145,
                padding: 9,
                borderRadius: 8,
                border: "1px solid #ccc",
              }}
            >
              {state.categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
              <option value="__new">+ New category</option>
            </select>
            <button disabled={disabled}>Add</button>
          </form>
          <div className="grid packing-grid">
            {state.categories.map((category) => {
              const items = state.items.filter((i) => i.category === category);
              return (
                <details open key={category}>
                  <summary>
                    {category} · {items.filter((i) => i.packed).length}/
                    {items.length}
                  </summary>
                  {items.map((item) => (
                    <div
                      className={"checkline" + (item.packed ? " done" : "")}
                      key={item.id}
                    >
                      <input
                        aria-label={item.title}
                        type="checkbox"
                        checked={item.packed}
                        disabled={disabled}
                        onChange={() =>
                          void save({
                            op: "item",
                            item: { ...item, packed: !item.packed },
                          })
                        }
                      />
                      <span>{item.title}</span>
                      <button
                        type="button"
                        className="link"
                        aria-label={`Edit ${item.title}`}
                        disabled={disabled}
                        onClick={() => setItemEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Remove ${item.title}`}
                        disabled={disabled}
                        onClick={() =>
                          void save({ op: "remove-item", id: item.id })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </details>
              );
            })}
          </div>
          {itemEdit && (
            <BookingDrawer
              title="Edit packing item"
              busy={busy}
              returnFocus={null}
              initialFocus="input[name=title]"
              onClose={() => setItemEdit(null)}
            >
              <form key={itemEdit.id} onSubmit={submitItem}>
                <label className="field">
                  Item
                  <input
                    type="text"
                    name="title"
                    required
                    defaultValue={itemEdit.title}
                  />
                </label>
                <label className="field">
                  Category
                  <select name="category" defaultValue={itemEdit.category}>
                    {state.categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <button disabled={disabled}>Save</button>
              </form>
            </BookingDrawer>
          )}
        </>
      )}
      {categoryEditor && (
        <BookingDrawer
          title="New category"
          busy={busy}
          returnFocus={null}
          initialFocus="input[name=category]"
          onClose={() => setCategoryEditor(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const title = String(
                new FormData(e.currentTarget).get("category") || "",
              );
              if (await save({ op: "category", title }))
                setCategoryEditor(false);
            }}
          >
            <label className="field">
              Category name
              <input name="category" required maxLength={60} />
            </label>
            <button disabled={disabled}>Add category</button>
          </form>
        </BookingDrawer>
      )}
      {legacy && (
        <details className="prep-legacy">
          <summary>
            {tab === "packing"
              ? "Existing lists & templates"
              : "Shared checklist"}
          </summary>
          {legacy}
        </details>
      )}
    </div>
  );
}
