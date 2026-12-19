import Link from "next/link";
import type { PrepSuggestion } from "../lib/smart-prep";
import { currentTripHref } from "../lib/trip-navigation";
function shortDue(value: string, today: string) {
  const label = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value + "T12:00:00Z"));
  return value < today
    ? `Overdue · ${label}`
    : value === today
      ? "Due today"
      : `Due ${label}`;
}
function title(s: PrepSuggestion) {
  return s.source === "payment"
    ? "Pay booking balance"
    : s.key.startsWith("transport:")
      ? `Sort transport to ${s.title.split(" → ").at(-1)}`
      : s.key.startsWith("entry:")
        ? "Check entry requirements"
        : s.title;
}
function detail(s: PrepSuggestion, today: string) {
  return s.due
    ? shortDue(s.due, today)
    : s.key.startsWith("transport:")
      ? "No transport added yet."
      : s.key.startsWith("entry:")
        ? "Official rules vary by nationality."
        : s.key === "passport"
          ? "Check validity before departure."
          : s.key === "insurance"
            ? "Check your cover."
            : s.key === "accommodation"
              ? "Some nights have no saved stay."
              : s.detail;
}
export function PrepChecklist({
  items,
  completed,
  compact,
  disabled,
  today,
  onToggle,
  onDismiss,
}: {
  items: PrepSuggestion[];
  completed: PrepSuggestion[];
  compact: boolean;
  disabled: boolean;
  today: string;
  onToggle: (s: PrepSuggestion, done: boolean) => void;
  onDismiss: (s: PrepSuggestion) => void;
}) {
  return (
    <div className="task-list">
      {(compact ? items.slice(0, 4) : items).map((s) => {
        const done = completed.some((c) => c.key === s.key);
        const row = (
          <label className={"checkline" + (done ? " done" : "")}>
            <input
              type="checkbox"
              checked={done}
              disabled={disabled}
              onChange={(e) => onToggle(s, e.currentTarget.checked)}
            />
            <span>
              {compact ? (
                <>
                  {title(s)}
                  {s.due && <small>{shortDue(s.due, today)}</small>}
                </>
              ) : (
                <>
                  <strong>{title(s)}</strong>
                  {!done && detail(s, today) && (
                    <small title={s.detail}>{detail(s, today)}</small>
                  )}
                </>
              )}
            </span>
          </label>
        );
        return compact ? (
          <div className="prep-preview-row" key={s.key}>
            {row}
          </div>
        ) : (
          <div className={"task" + (done ? " complete" : "")} key={s.key}>
            {row}
            {!done && (
              <div className="actions">
                {s.official ? (
                  <a
                    className="link"
                    href={s.official.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {s.action} ↗
                  </a>
                ) : (
                  !s.href.includes("view=research") && (
                    <Link className="link" href={currentTripHref(s.href)}>
                      {s.action} ↗
                    </Link>
                  )
                )}
                <button
                  type="button"
                  className="secondary"
                  disabled={disabled}
                  onClick={() => onDismiss(s)}
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        );
      })}
      {!items.length && <p className="muted">All set.</p>}
    </div>
  );
}
