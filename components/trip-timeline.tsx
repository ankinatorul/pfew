import type { ElementType } from "react";
export type TimelineRow = {
  key: string;
  title: string;
  time?: string;
  subtitle?: string;
  kind?: string;
  href?: string;
  onEdit?: () => void;
};
export const timelineSymbol = (kind?: string) =>
  kind === "food"?"♧":kind === "transport"
    ? "✈"
    : kind === "stay" || kind === "check-in"
      ? "⌂"
      : kind === "check-out"
        ? "↗"
        : "⌖";
export function TripTimeline({
  rows,
  LinkComponent = "a",
}: {
  rows: TimelineRow[];
  LinkComponent?: ElementType;
}) {
  return (
    <div className="trip-timeline" role="list" aria-label="Today’s saved plans">
      {rows.map((row) => (
        <div className="line" role="listitem" key={row.key}>
          <span className="time">{row.time || "Anytime"}</span>
          <span className="symbol" aria-hidden="true">
            {timelineSymbol(row.kind)}
          </span>
          <div className="line-copy">
            <strong>{row.title}</strong>
            {row.subtitle && <div className="muted">{row.subtitle}</div>}
          </div>
          {row.href ? (
            <LinkComponent className="link" aria-label={`View ${row.title}`} href={row.href}>
              View
            </LinkComponent>
          ) : row.onEdit ? (
            <button
              type="button"
              className="link"
              aria-label={`Edit ${row.title}`}
              onClick={row.onEdit}
            >
              Edit
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
