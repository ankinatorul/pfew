"use client";
import { BedDouble, Plus, X } from "lucide-react";
import { useRef, useState, type ElementType, type FormEvent } from "react";
import type { DayTodo, ItineraryDay } from "../lib/itinerary-day";

export function TonightStay({
  tonight,
  addHref,
  bookingHref,
  canEdit,
  onOpen,
  LinkComponent = "a",
}: {
  tonight: ItineraryDay["tonight"];
  // Opens the booking editor in place instead of following the link.
  onOpen?: (id: string) => void;
  addHref: string;
  bookingHref: (id: string) => string;
  canEdit: boolean;
  LinkComponent?: ElementType;
}) {
  if (!tonight.stays.length && !tonight.needed) return null;
  return (
    <div
      className={"tonight-stay" + (tonight.stays.length ? "" : " missing")}
      aria-label="Where you’re staying tonight"
    >
      <span className="tonight-icon" aria-hidden="true">
        <BedDouble size={18} />
      </span>
      <div className="tonight-copy">
        <small>Tonight</small>
        {tonight.stays.length ? (
          tonight.stays.map((stay) => {
            const label = (
              <>
                <strong>{stay.title}</strong>
                {stay.location && (
                  <span className="muted">{stay.location}</span>
                )}
              </>
            );
            return onOpen ? (
              <button
                key={stay.id}
                type="button"
                className="tonight-open"
                aria-label={`Edit ${stay.title}`}
                onClick={() => onOpen(stay.id)}
              >
                {label}
              </button>
            ) : (
              <LinkComponent key={stay.id} href={bookingHref(stay.id)}>
                {label}
              </LinkComponent>
            );
          })
        ) : (
          <strong>No accommodation set</strong>
        )}
      </div>
      {!tonight.stays.length && canEdit && (
        <LinkComponent className="link" href={addHref}>
          Add a stay
        </LinkComponent>
      )}
    </div>
  );
}

type Draft = { id: string; title: string };

export function DayTodos({
  todos,
  day,
  canAdd,
  onAdd,
  onToggle,
  onRemove,
  onOpen,
}: {
  todos: DayTodo[];
  day: string;
  canAdd: boolean;
  onAdd: (id: string, title: string) => Promise<boolean>;
  onToggle: (todo: DayTodo) => Promise<boolean>;
  onRemove: (todo: DayTodo) => void;
  onOpen: (id: string) => void;
}) {
  const [text, setText] = useState(""),
    [drafts, setDrafts] = useState<Draft[]>([]),
    // Local completion state, kept until the server catches up. Each toggle
    // bumps the row's revision, so quick repeat taps send the expected one.
    [local, setLocal] = useState<
      Record<string, { done: boolean; revision: number; busy: boolean }>
    >({}),
    input = useRef<HTMLInputElement>(null);
  // Saved drafts disappear once the server list includes them.
  const pending = drafts.filter((d) => !todos.some((t) => t.id === d.id));
  const state = (todo: DayTodo) => {
    const mine = local[todo.id];
    return mine && mine.revision >= todo.revision
      ? mine
      : { done: todo.done, revision: todo.revision, busy: false };
  };
  const done = (todo: DayTodo) => state(todo).done;
  const remaining = todos.filter((t) => !done(t)).length + pending.length;
  async function add(event: FormEvent) {
    event.preventDefault();
    const title = text.trim();
    if (!title) return;
    const draft = { id: crypto.randomUUID(), title };
    setDrafts((list) => [...list, draft]);
    setText("");
    input.current?.focus();
    if (!(await onAdd(draft.id, title))) {
      setDrafts((list) => list.filter((d) => d.id !== draft.id));
      setText((current) => current || title);
    }
  }
  async function toggle(todo: DayTodo) {
    const current = state(todo);
    if (current.busy) return;
    const next = { done: !current.done, revision: current.revision };
    setLocal((map) => ({ ...map, [todo.id]: { ...next, busy: true } }));
    const saved = await onToggle({ ...todo, revision: current.revision });
    setLocal((map) => {
      const rest = { ...map };
      delete rest[todo.id];
      if (saved)
        rest[todo.id] = { ...next, revision: next.revision + 1, busy: false };
      return rest;
    });
  }
  const total = todos.length + pending.length;
  return (
    <section className="card day-todos" aria-label={`To-do for ${day}`}>
      <div className="day-todos-head">
        <h3>To-do</h3>
        {total > 0 && (
          <small className="muted">
            {remaining ? `${remaining} left` : "All done"}
          </small>
        )}
      </div>
      {total > 0 && (
        <ul role="list">
          {todos.map((todo) => (
            <li key={todo.id} className={done(todo) ? "done" : ""}>
              <input
                type="checkbox"
                checked={done(todo)}
                disabled={!canAdd}
                aria-label={`Done: ${todo.title}`}
                onChange={() => void toggle(todo)}
              />
              {canAdd ? (
                <button
                  type="button"
                  className="todo-title"
                  onClick={() => onOpen(todo.id)}
                  aria-label={`Edit ${todo.title}`}
                >
                  {todo.title}
                  {todo.notes && <small className="muted">{todo.notes}</small>}
                </button>
              ) : (
                <span className="todo-title">
                  {todo.title}
                  {todo.notes && <small className="muted">{todo.notes}</small>}
                </span>
              )}
              {canAdd && (
                <button
                  type="button"
                  className="todo-remove"
                  aria-label={`Remove ${todo.title}`}
                  onClick={() => onRemove(todo)}
                >
                  <X size={16} />
                </button>
              )}
            </li>
          ))}
          {pending.map((draft) => (
            <li key={draft.id} className="saving" aria-busy="true">
              <input type="checkbox" disabled aria-label={draft.title} />
              <span className="todo-title">{draft.title}</span>
            </li>
          ))}
        </ul>
      )}
      {canAdd ? (
        <form className="todo-add" onSubmit={add}>
          <Plus size={18} aria-hidden="true" />
          <input
            ref={input}
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a to-do and press Enter"
            aria-label="Add a to-do for this day"
          />
          {text.trim() && <button type="submit">Add</button>}
        </form>
      ) : (
        total === 0 && <p className="muted">Nothing to do yet.</p>
      )}
    </section>
  );
}
