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
    <nav className="prep-navigation tabs" aria-label="Preparation sections">
      {[
        ["checklist", "Before you go", "prep"],
        ["packing", "Packing", "packing"],
      ].map(([key, label, query]) => (
        <LinkComponent
          key={key}
          href={`/trips/${tripId}?view=${query}`}
          aria-current={
            key === view || (key === "checklist" && view === "reminders")
              ? "page"
              : undefined
          }
        >
          {label}
        </LinkComponent>
      ))}
    </nav>
  );
}
