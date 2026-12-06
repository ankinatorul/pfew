import type { ElementType } from "react";
export function PrepNavigation({
  tripId,
  view,
  LinkComponent = "a",
}: {
  LinkComponent?: ElementType;
  tripId: string;
  view: "checklist" | "packing" | "reminders";
}) {
  return (
    <nav className="prep-navigation" aria-label="Preparation sections">
      {[
        ["checklist", "Checklist", "prep"],
        ["packing", "Packing", "packing"],
        ["reminders", "Reminders", "prep&group=reminders"],
      ].map(([key, label, query]) => (
        <LinkComponent
          key={key}
          href={`/trips/${tripId}?view=${query}`}
          aria-current={key === view ? "page" : undefined}
        >
          {label}
        </LinkComponent>
      ))}
    </nav>
  );
}
