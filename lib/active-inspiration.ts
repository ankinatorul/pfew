import type { Segment } from "./domain";
import type { DuringTripPlan } from "./during-trip";
import {
  activityCategories,
  type ItineraryCommand,
  type ItineraryIdea,
  type ItineraryActivity,
} from "./itinerary-input";
import { normalizedTitle } from "./readiness";
export type ActiveIdea = {
  id: string;
  source: "segment" | "ai";
  title: string;
  note: string;
  command: ItineraryCommand;
};
export function activeInspiration(
  plan: DuringTripPlan,
  segments: Segment[],
  saved: ItineraryIdea[],
): ActiveIdea[] {
  if (!plan.destinationId || plan.transition) return [];
  const destinationIds = [
    plan.destinationId,
    plan.destinationLocationId,
  ].filter(Boolean);
  const seen = new Set(plan.items.map((i) => normalizedTitle(i.title)));
  const ideas: ActiveIdea[] = [...segments]
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    .filter((s) => {
      const eligible =
        s.status === "idea" &&
        s.kind === "activity" &&
        (s.destination_id === plan.destinationId ||
          (s as ItineraryActivity).destination_location_id ===
            plan.destinationId) &&
        s.start_date === s.end_date &&
        !seen.has(normalizedTitle(s.title));
      if (eligible) seen.add(normalizedTitle(s.title));
      return eligible;
    })
    .map((s) => ({
      id: s.id,
      source: "segment",
      title: s.title,
      note: s.notes,
      command: {
        op: "save",
        input: {
          id: s.id,
          revision: s.itinerary_revision || 0,
          title: s.title,
          day: plan.day,
          start: "",
          end: "",
          location: s.address || "",
          notes: s.notes,
          category: activityCategories.includes(
            (s as ItineraryActivity)
              .activity_category as (typeof activityCategories)[number],
          )
            ? ((s as ItineraryActivity)
                .activity_category as (typeof activityCategories)[number])
            : "",
          destination: plan.destinationId!,
        },
      },
    }));
  for (const idea of [...saved].sort((a, b) => a.id.localeCompare(b.id))) {
    const key = normalizedTitle(idea.title);
    if (
      idea.source !== "ai" ||
      idea.dismissed ||
      idea.accepted_segment_id ||
      idea.context?.day !== plan.day ||
      !destinationIds.includes(idea.context?.destination_id || "") ||
      seen.has(key)
    )
      continue;
    seen.add(key);
    ideas.push({
      id: idea.id,
      source: "ai",
      title: idea.title,
      note: idea.note,
      command: {
        op: "add-idea",
        id: idea.id,
        day: plan.day,
        destination: plan.destinationId,
      },
    });
  }
  return ideas;
}

// A transit day can offer already-saved ideas with an explicit destination.
// Keep the normal day's conservative context rules and all scheduling writes intact.
export function transitInspiration(
  plan: DuringTripPlan,
  segments: Segment[],
  saved: ItineraryIdea[],
): ActiveIdea[] {
  if (!plan.transition) return [];
  const destinations = segments.filter(
    (s) =>
      s.kind === "destination" &&
      s.status !== "idea" &&
      s.start_date <= plan.day &&
      s.end_date >= plan.day,
  );
  const seen = new Set(plan.items.map((i) => normalizedTitle(i.title)));
  return saved.flatMap((idea) => {
    const destination = idea.context?.destination_id,
      key = normalizedTitle(idea.title);
    if (
      idea.source !== "ai" ||
      idea.dismissed ||
      idea.accepted_segment_id ||
      idea.context?.day !== plan.day ||
      !destination ||
      !destinations.some(
        (s) => s.id === destination || s.location_id === destination,
      ) ||
      seen.has(key)
    )
      return [];
    seen.add(key);
    return [
      {
        id: idea.id,
        source: "ai" as const,
        title: idea.title,
        note: idea.note,
        command: {
          op: "add-idea" as const,
          id: idea.id,
          day: plan.day,
          destination,
        },
      },
    ];
  });
}
