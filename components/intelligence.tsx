import Link from "next/link";
import { access } from "../lib/access";
import type { Trip, Segment } from "../lib/domain";
import { visibleFinding, type Finding } from "../lib/trip-check";
import {
  runTripCheck,
  decideFinding,
  restoreFinding,
} from "../app/intelligence-actions";
import { Submit } from "./forms";
import { Discovery, type SavedPlace } from "./discovery";
export async function Intelligence({
  trip,
  segments,
  view,
  canEdit = true,
  searchQuery,
}: {
  trip: Trip;
  segments: Segment[];
  view: "check" | "places";
  canEdit?: boolean;
  searchQuery?: string;
}) {
  const { db } = await access();
  const base = "/trips/" + trip.id;
  const tables =
    view === "check"
      ? ["trip_check_findings", "finding_decisions", "trip_check_runs"]
      : ["saved_places"];
  const result = await Promise.all(
    tables.map((t) => db.from(t).select("*").eq("trip_id", trip.id)),
  );
  if (
    result.some(
      (r) => r.error?.code === "PGRST205" || r.error?.code === "42P01",
    )
  )
    return (
      <section className="card">
        <h2>A little setup before discovery.</h2>
        <p>
          Run migration 006 in Supabase SQL Editor to enable Trip Check, Ideas
          and saved places.
        </p>
      </section>
    );
  if (result.some((r) => r.error))
    throw new Error("Could not load trip intelligence");
  const rows = Object.fromEntries(
    tables.map((t, i) => [t, result[i].data || []]),
  );
  if (view === "places")
    return (
      <Discovery
        trip={trip}
        segments={segments}
        places={rows.saved_places as SavedPlace[]}
        canEdit={canEdit}
        searchQuery={searchQuery}
      />
    );
  if (view === "check") {
    const findings = rows.trip_check_findings as (Finding & {
      id: string;
      active: boolean;
      checked_at: string;
    })[];
    const decisions = rows.finding_decisions as {
      finding_id: string;
      decision: string;
      remind_after: string | null;
    }[];
    const decision = (id: string) => decisions.find((d) => d.finding_id === id);
    const visible = findings.filter((f) =>
      visibleFinding(f.active, decision(f.id)),
    );
    const handled = findings.filter(
      (f) => f.active && !visibleFinding(f.active, decision(f.id)),
    );
    const last = rows.trip_check_runs[0] as
      { checked_at: string; finding_count: number } | undefined;
    return (
      <>
        <h1>Trip Check</h1>
        <p>
          Checks use your saved trip information. They do not verify
          reservations or official entry requirements.
        </p>
        <form action={runTripCheck}>
          <input type="hidden" name="trip_id" value={trip.id} />
          <Submit>{last ? "Run Trip Check again" : "Check my trip"}</Submit>
        </form>
        {last && (
          <p className="muted">
            Last checked{" "}
            {new Date(last.checked_at).toLocaleString("en", {
              timeZone: trip.timezone,
            })}{" "}
            · {trip.timezone}. Rerun after changing your plans.
          </p>
        )}
        <div className="grid">
          {visible.map((f) => (
            <article
              className={"card " + (f.priority === "attention" ? "pink" : "")}
              key={f.id}
            >
              <span className="pill">Observation · {f.priority}</span>
              <h3>{f.title}</h3>
              <p>{f.observation}</p>
              <p className="muted">{f.uncertainty}</p>
              <Link
                className="button secondary"
                href={base + "?view=" + f.action_view}
              >
                Add / review details ↗
              </Link>
              <form action={decideFinding} className="finding-actions">
                <input type="hidden" name="trip_id" value={trip.id} />
                <input type="hidden" name="finding_id" value={f.id} />
                {[
                  ["already_arranged", "Already arranged"],
                  ["not_needed", "Not needed"],
                  ["dismissed", "Dismiss"],
                  ["remind_later", "Remind in 24 hours"],
                ].map(([value, label]) => (
                  <button
                    className="button secondary"
                    name="decision"
                    value={value}
                    key={value}
                  >
                    {label}
                  </button>
                ))}
              </form>
            </article>
          ))}
        </div>
        {last && !visible.length && (
          <section className="card lime">
            <h3>Nothing needs your attention in this saved check.</h3>
            <p>
              This is not a guarantee that every arrangement or travel
              requirement is complete.
            </p>
          </section>
        )}
        {handled.length > 0 && (
          <details>
            <summary>Handled or snoozed findings ({handled.length})</summary>
            {handled.map((f) => (
              <section className="card" key={f.id}>
                <h3>{f.title}</h3>
                <p className="muted">
                  {decision(f.id)?.decision.replaceAll("_", " ")}
                </p>
                <form action={restoreFinding}>
                  <input type="hidden" name="trip_id" value={trip.id} />
                  <input type="hidden" name="finding_id" value={f.id} />
                  <Submit>Show again</Submit>
                </form>
              </section>
            ))}
          </details>
        )}
      </>
    );
  }
}
