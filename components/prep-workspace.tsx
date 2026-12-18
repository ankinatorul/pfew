"use client";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { ArrowRight, Check, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import type { Trip } from "../lib/domain";
import { changePersonalPrep } from "../app/personal-prep-actions";
import {
  packingExtras,
  type PersonalPrepCommand,
  type PrepResult,
  type PrepSnapshot,
  type PersonalPackingItem,
  type PersonalReminder,
} from "../lib/personal-prep";
import { dueLabel, visiblePrep, type PrepSuggestion } from "../lib/smart-prep";
import { normalizedTitle } from "../lib/readiness";
import { PrepNavigation } from "./prep-navigation";

export type PrepWorkspaceProps = {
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
  const [extras, setExtras] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const itemForm = useRef<HTMLFormElement>(null);
  const reminderForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (itemEdit) itemForm.current?.querySelector("input")?.focus();
  }, [itemEdit]);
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
  return (
    <div className="prep-workspace">
      <header className="prep-page-heading">
        <div>
          <p className="prep-eyebrow">A little preparation</p>
          <h1>Prep</h1>
        </div>
        <span className="prep-private">
          <ShieldCheck size={16} aria-hidden="true" /> Personal to you
        </span>
      </header>
      <PrepNavigation
        tripId={trip.id}
        view={tab === "packing" ? "packing" : "checklist"}
        LinkComponent={Link}
      />
      {(!ready || loadError) && (
        <p className="prep-notice" role="status">
          {loadError ||
            "Personal prep is temporarily unavailable. Your existing trip lists are still accessible below."}
        </p>
      )}
      {error && (
        <p className="prep-notice" role="alert">
          {error}
        </p>
      )}
      <span className="sr-only" role="status">
        {busy ? "Saving…" : announcement}
      </span>
      {tab === "before" ? (
        <>
          <section
            className="prep-panel"
            aria-labelledby="prep-suggestions-title"
          >
            <div className="prep-section-heading">
              <h2 id="prep-suggestions-title">Worth checking</h2>
              <span className="prep-count">{visible.length}</span>
            </div>
            {!visible.length && (
              <p className="prep-empty">Nothing else to check right now.</p>
            )}
            <ul className="prep-suggestions">
              {visible.map((s) => (
                <li key={s.key} className="prep-suggestion">
                  {s.due && (
                    <span className={s.due <= today ? "prep-due" : "prep-meta"}>
                      {dueLabel(s.due, today)}
                    </span>
                  )}
                  <h3>{s.title}</h3>
                  <p>{s.detail}</p>
                  <div className="prep-actions">
                    <Link className="prep-action-link" href={s.href}>
                      {s.action}
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    {s.official && (
                      <a
                        className="prep-action-link"
                        href={s.official.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {s.official.name} ↗
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        void save({
                          op: "decision",
                          decision: {
                            key: s.key,
                            evidence: s.evidence,
                            status: "completed",
                          },
                        })
                      }
                    >
                      Already sorted
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        void save({
                          op: "decision",
                          decision: {
                            key: s.key,
                            evidence: s.evidence,
                            status: "dismissed",
                          },
                        })
                      }
                    >
                      Not relevant
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {!!hidden.length && (
              <details className="prep-hidden">
                <summary>Sorted & dismissed · {hidden.length}</summary>
                <ul>
                  {hidden.map((s) => (
                    <li key={s.key}>
                      <span>
                        {s.title}
                        <small>
                          {state.decisions.find((d) => d.key === s.key)
                            ?.status === "completed"
                            ? "Already sorted"
                            : "Not relevant"}
                        </small>
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void save({ op: "restore", key: s.key })}
                        aria-label={`Restore ${s.title}`}
                      >
                        <RotateCcw size={14} aria-hidden="true" /> Restore
                        <span className="sr-only"> {s.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
          <section
            className="prep-panel"
            aria-labelledby="personal-reminders-title"
          >
            <div className="prep-section-heading">
              <h2 id="personal-reminders-title">My reminders</h2>
              <span className="prep-meta">In-app only</span>
            </div>
            {!state.reminders.length && (
              <p className="prep-empty">
                A place for anything you want to remember.
              </p>
            )}
            <ul className="prep-reminders">
              {[...state.reminders]
                .sort(
                  (a, b) =>
                    Number(a.done) - Number(b.done) ||
                    (a.due || "9999").localeCompare(b.due || "9999"),
                )
                .map((r) => (
                  <li id={`reminder-${r.id}`} key={r.id}>
                    <label className={r.done ? "is-packed" : ""}>
                      <input
                        type="checkbox"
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
                        {r.title}
                        {r.due && (
                          <small
                            className={
                              !r.done && r.due <= today ? "prep-due" : ""
                            }
                          >
                            {dueLabel(r.due, today)}
                          </small>
                        )}
                      </span>
                    </label>
                    <div className="prep-actions">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setReminderEdit(r)}
                        aria-label={`Edit ${r.title}`}
                      >
                        Edit<span className="sr-only"> {r.title}</span>
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          void save({ op: "remove-reminder", id: r.id })
                        }
                        aria-label={`Delete ${r.title}`}
                      >
                        Delete<span className="sr-only"> {r.title}</span>
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
            <form
              ref={reminderForm}
              key={reminderEdit?.id || "new-reminder"}
              onSubmit={submitReminder}
              className="prep-entry-form"
              aria-label={reminderEdit ? "Edit reminder" : "Add reminder"}
            >
              <fieldset disabled={disabled}>
                <label>
                  Reminder
                  <input
                    name="title"
                    required
                    maxLength={200}
                    defaultValue={reminderEdit?.title || ""}
                    placeholder="Something to remember"
                  />
                </label>
                <label>
                  Due date (optional)
                  <input
                    type="date"
                    name="due"
                    defaultValue={reminderEdit?.due || ""}
                  />
                </label>
                <button className="prep-primary" type="submit">
                  {reminderEdit ? "Save reminder" : "Add reminder"}
                </button>
                {reminderEdit && (
                  <button type="button" onClick={() => setReminderEdit(null)}>
                    Cancel
                  </button>
                )}
              </fieldset>
            </form>
          </section>
        </>
      ) : (
        <>
          <section
            className="prep-packing-progress"
            aria-label="Your packing progress"
          >
            <div>
              <p className="prep-eyebrow">Your personal list</p>
              <h2>
                {packed} / {state.items.length} packed
              </h2>
            </div>
            <span className="prep-progress-percent">
              {state.items.length
                ? Math.round((packed / state.items.length) * 100)
                : 0}
              %
            </span>
            <progress
              aria-label="Packing progress"
              value={packed}
              max={state.items.length || 1}
            />
          </section>
          {ready && !state.initialized && !busy && (
            <button
              type="button"
              className="prep-primary"
              onClick={() => void save({ op: "initialize" })}
            >
              Start my packing list
            </button>
          )}
          {!!offered.length && (
            <section
              className="prep-panel prep-extras"
              aria-label="Suggested extras"
            >
              <h2>A few optional extras</h2>
              <div className="prep-extra-options">
                {offered.map((e) => (
                  <label key={e.key}>
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={extras.includes(e.key)}
                      onChange={(event) =>
                        setExtras(
                          event.target.checked
                            ? [...extras, e.key]
                            : extras.filter((k) => k !== e.key),
                        )
                      }
                    />
                    <span>
                      {e.title}
                      <small>{e.reason}</small>
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={disabled || !extras.length}
                onClick={async () => {
                  if (await save({ op: "extras", keys: extras })) setExtras([]);
                }}
              >
                Add selected
              </button>
            </section>
          )}
          <form
            ref={itemForm}
            key={itemEdit?.id || "new-item"}
            className="prep-entry-form prep-panel"
            onSubmit={submitItem}
            aria-label={itemEdit ? "Edit packing item" : "Add packing item"}
          >
            <fieldset disabled={disabled || !state.initialized}>
              <label>
                Item name
                <input
                  name="title"
                  required
                  maxLength={200}
                  placeholder="Add something to pack"
                  defaultValue={itemEdit?.title || ""}
                />
              </label>
              <label>
                Category
                <select
                  name="category"
                  defaultValue={itemEdit?.category || state.categories[0]}
                >
                  {state.categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <button className="prep-primary" type="submit">
                {itemEdit ? "Save item" : "Add item"}
              </button>
              {itemEdit && (
                <button type="button" onClick={() => setItemEdit(null)}>
                  Cancel
                </button>
              )}
            </fieldset>
          </form>
          <div className="prep-packing-grid">
            {state.categories.map((category) => {
              const items = state.items.filter((i) => i.category === category);
              return (
                <details className="prep-packing-category" key={category} open>
                  <summary>
                    <span>{category}</span>
                    <span className="prep-count">
                      {items.filter((i) => i.packed).length} / {items.length}
                    </span>
                  </summary>
                  <ul>
                    {items.map((i) => (
                      <li key={i.id} role="group" aria-label={i.title}>
                        <label className={i.packed ? "is-packed" : ""}>
                          <input
                            type="checkbox"
                            checked={i.packed}
                            disabled={disabled}
                            onChange={() =>
                              void save({
                                op: "item",
                                item: { ...i, packed: !i.packed },
                              })
                            }
                          />
                          <span>{i.title}</span>
                        </label>
                        <details className="prep-item-menu">
                          <summary aria-label={`Actions for ${i.title}`}>
                            •••
                          </summary>
                          <div>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => setItemEdit(i)}
                              aria-label={`Edit or move ${i.title}`}
                            >
                              Edit or move
                              <span className="sr-only"> {i.title}</span>
                            </button>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                void save({ op: "remove-item", id: i.id })
                              }
                              aria-label={`Delete ${i.title}`}
                            >
                              Delete<span className="sr-only"> {i.title}</span>
                            </button>
                          </div>
                        </details>
                      </li>
                    ))}
                  </ul>
                  {!items.length && <p className="prep-empty">No items yet.</p>}
                </details>
              );
            })}
          </div>
          <form
            className="prep-entry-form prep-custom-category"
            aria-label="Add category"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (
                await save({
                  op: "category",
                  title: String(new FormData(form).get("category") || ""),
                })
              )
                form.reset();
            }}
          >
            <fieldset disabled={disabled}>
              <label>
                Custom category
                <input
                  name="category"
                  required
                  maxLength={100}
                  placeholder="e.g. Camera gear"
                />
              </label>
              <button type="submit">
                <Plus size={16} aria-hidden="true" /> Add category
              </button>
            </fieldset>
          </form>
        </>
      )}
      {legacy && (
        <details className="prep-legacy">
          <summary>
            {tab === "packing"
              ? "Existing trip packing lists & templates"
              : "Shared trip checklist"}
          </summary>
          <p className="prep-meta">
            These existing records keep their trip sharing permissions.
          </p>
          {legacy}
        </details>
      )}
      <p className="prep-footer">
        <Check size={14} aria-hidden="true" /> Your personal{" "}
        {tab === "packing" ? "packing" : "reminders and suggestion choices"}{" "}
        stay private to your account.
      </p>
    </div>
  );
}
