"use client";
import { useTripClock } from "../lib/use-trip-clock";
import { lifecycle } from "../lib/domain";
export function TripHeaderTiming({
  start,
  end,
  timezone,
  initialPhase,
  countdown,
  dayNumber,
}: {
  start: string;
  end: string;
  timezone: string;
  initialPhase: string;
  countdown: number | null;
  dayNumber?: number | null;
}) {
  const clock = useTripClock();
  const stage =
    clock === null
      ? initialPhase
      : lifecycle(start, end, timezone, new Date(clock));
  let remaining = countdown;
  if (clock !== null && stage === "upcoming") {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(clock));
    remaining = Math.round(
      (Date.parse(start + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) /
        86400000,
    );
  }
  return (
    <>
      {stage === "upcoming" && remaining !== null && (
        <span className="overview-countdown">
          {remaining === 1 ? "Tomorrow" : `${remaining} days to go`}
        </span>
      )}
      {stage === "traveling" && (
        <span className="overview-status">
          Traveling now
          {stage === initialPhase && dayNumber ? ` · Day ${dayNumber}` : ""}
        </span>
      )}
      {stage === "past" && (
        <span className="overview-status">Completed trip</span>
      )}
      {stage === "unknown" && (
        <span className="overview-status">Travel dates need checking</span>
      )}
    </>
  );
}
