import { PrepNavigation } from "../prep-navigation";
import { PrepSuggestions } from "../readiness-suggestions";
import Link from "next/link";
import { access } from "../../lib/access";
import type { Trip, Segment } from "../../lib/domain";
import { localToday, type Task } from "../../lib/essentials";
import { TaskForm, Remove, Toggle } from "./forms";

// Compatibility workspace for the existing shared checklist, nested under Prep.
export async function EssentialsView({
  trip,
  segments,
  edit,
}: {
  trip: Trip;
  segments: Segment[];
  edit?: string;
}) {
  const { db } = await access();
  const context = {
    days:
      Math.round(
        (Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 86400000,
      ) + 1,
    destinations: segments
      .filter((item) => item.kind === "destination" && item.status !== "idea")
      .map((item) => item.title),
    transportModes: [
      ...new Set(
        segments
          .filter((item) => item.kind === "transport" && item.status !== "idea")
          .map((item) => item.transport_mode)
          .filter(Boolean),
      ),
    ],
    hasBookings: false,
  };
  const base = `/trips/${trip.id}?view=prep&group=shared`;
  const tables = ["prep_tasks", "bookings"];
  const result = await Promise.all(
    tables.map((table) => db.from(table).select("*").eq("trip_id", trip.id)),
  );
  if (
    result.some(
      (r) => r.error?.code === "PGRST205" || r.error?.code === "42P01",
    )
  )
    return (
      <p role="status">
        The shared checklist is temporarily unavailable. Your saved trip is
        still accessible from Prep.
      </p>
    );
  if (result.some((r) => r.error))
    throw new Error("Could not load travel essentials");
  const rows = Object.fromEntries(
    tables.map((table, i) => [table, result[i].data || []]),
  );
  const readinessContext = {
    ...context,
    hasBookings: !!rows.bookings?.length,
    transportModes: [
      ...new Set([
        ...context.transportModes,
        ...(rows.bookings || [])
          .filter((item) => item.category === "flight")
          .map(() => "flight"),
      ]),
    ],
  };
  const tasks = rows.prep_tasks as Task[];
  const completed = tasks.filter((t) => t.done).length;
  const today = localToday(trip.timezone);
  return (
    <>
      <h1>Prep</h1>
      <PrepNavigation
        tripId={trip.id}
        LinkComponent={Link}
        view={"checklist"}
      />
      <h2>Shared trip checklist</h2>
      <section className="card lime">
        <h3>
          {completed} of {tasks.length} tasks complete
        </h3>
        <progress
          aria-label="Preparation progress"
          value={completed}
          max={tasks.length || 1}
        />
        <p className="muted">
          Custom reminders and tasks you approved from source notes. No entry
          requirement is determined automatically.{" "}
          <Link href={"/trips/" + trip.id + "?view=research"}>
            Open official-source research ↗
          </Link>
        </p>
      </section>
      {[...new Set(tasks.map((t) => t.category))].map((category) => (
        <section key={category}>
          <h3>{category}</h3>
          <div className="grid">
            {tasks
              .filter((t) => t.category === category)
              .sort((a, b) =>
                (a.due_date || "9999").localeCompare(b.due_date || "9999"),
              )
              .map((t) => (
                <article className="card" key={t.id} id={`task-${t.id}`}>
                  <span className="pill">
                    {t.priority} priority · {t.done ? "Complete" : "Open"}
                  </span>
                  <h3>
                    {t.booking_id ? (
                      <Link
                        href={`/trips/${trip.id}?view=bookings&edit=${t.booking_id}`}
                      >
                        {t.title}
                      </Link>
                    ) : (
                      t.title
                    )}
                  </h3>
                  <p>
                    {t.due_date ? "Due " + t.due_date : "No due date"}
                    {!t.done && t.due_date && t.due_date < today
                      ? " · Ready for your attention"
                      : ""}
                  </p>
                  <Toggle
                    table="prep_tasks"
                    trip={trip.id}
                    id={t.id}
                    value={t.done}
                  />
                  <div className="actions">
                    <Link data-edit-action href={base + "&edit=" + t.id}>
                      Edit task
                    </Link>
                    <Remove table="prep_tasks" trip={trip.id} id={t.id} />
                  </div>
                </article>
              ))}
          </div>
        </section>
      ))}
      {!tasks.length && (
        <div className="empty">
          A fresh checklist. Add what matters for your trip.
        </div>
      )}
      <PrepSuggestions
        tripId={trip.id}
        existing={tasks}
        context={readinessContext}
      />
      <TaskForm trip={trip} item={tasks.find((t) => t.id === edit)} />
    </>
  );
}
