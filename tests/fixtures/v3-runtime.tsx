// Test transport only: the production application never imports this module.
import {
  trips as seeded,
  segments as seededSegments,
  bookings as seededBookings,
  ideas as seededIdeas,
  prep as seededPrep,
  ids,
} from "./v3-data";
import {
  applyPersonalPrep,
  type PersonalPrepCommand,
} from "../../lib/personal-prep";
import { useRouter as router } from "./batch01-navigation";
export {
  default,
  usePathname,
  useSearchParams,
} from "./batch01-navigation";
export function useRouter(){return {...router(),refresh:()=>window.dispatchEvent(new Event("pfew:v3:refresh"))};}
export function unstable_rethrow() {}
export function redirect(url: string): never {
  throw Object.assign(new Error("Fixture redirect"), { destination: url });
}
export function notFound(): never {
  throw new Error("Not found");
}
import type { Trip, Segment } from "../../lib/domain";
import type { ManagedBooking } from "../../lib/booking-budget";
import type { PrepSnapshot } from "../../lib/personal-prep";
import type { ItineraryCommand, ItineraryIdea } from "../../lib/itinerary";
import { tripBasicsSchema } from "../../lib/trip-drafts";
import type { ReviewInput } from "../../lib/trip-review";
import type { CollectionEntry } from "../../lib/booking-collection";
import { overviewSegment } from "./trip-overview";
type FixtureTrip = Trip & { draft_step?: number; updated_at?: string };
type Records = {
  trips: FixtureTrip[];
  segments: Segment[];
  bookings: ManagedBooking[];
  ideas: ItineraryIdea[];
  personal: Record<string, PrepSnapshot>;
  entries: CollectionEntry[];
};
const key = "pfew:v3:records";
export function store(): Records {
  return (
    JSON.parse(sessionStorage.getItem(key) || "null") || {
      trips: seeded,
      segments: seeded.flatMap(seededSegments),
      bookings: seeded.flatMap(seededBookings),
      ideas: seeded.flatMap(seededIdeas),
      personal: Object.fromEntries(seeded.map((t) => [t.id, seededPrep(t)])),
      entries: [],
    }
  );
}
function write(value: ReturnType<typeof store>) {
  sessionStorage.setItem(key, JSON.stringify(value));
}
export async function access() {
  const current = store();
  return {
    user: {
      id: "v3-owner",
      email: "traveler@example.test",
      user_metadata: { name: "Traveler" },
    },
    db: {
      rpc: async (name: string) => ({
        error: null,
        data:
          name === "trip_people"
            ? [
                {
                  user_id: "v3-owner",
                  membership_id: null,
                  role: "owner",
                  name: "Traveler",
                  email: null,
                  avatar_url: null,
                },
              ]
            : name === "manage_trip_share_link"
              ? { enabled: false, revision: 0 }
              : 1,
      }),
      from(table: string) {
        const eq: Record<string, unknown> = {};
        let fields = "*";
        const rows = () => {
          const data =
            table === "trips"
              ? current.trips
              : table === "trip_segments"
                ? current.segments
                : table === "bookings"
                  ? current.bookings
                  : table === "ai_suggestions"
                    ? current.ideas
                    : table === "personal_trip_prep"
                      ? [
                          {
                            trip_id: eq.trip_id,
                            ...current.personal[String(eq.trip_id)],
                          },
                        ]
                      : table === "trip_onboarding"
                        ? [
                            {
                              trip_id: eq.trip_id,
                              preferences: { booking_intake: current.entries },
                            },
                          ]
                        : [];
          return data.filter((r) =>
            Object.entries(eq).every(
              ([k, v]) =>
                k === "user_id" ||
                (r as unknown as Record<string, unknown>)[k] === v,
            ),
          );
        };
        const q = {
          select: (s: string) => {
            fields = s;
            void fields;
            return q;
          },
          eq: (k: string, v: unknown) => {
            eq[k] = v;
            return q;
          },
          order: () => q,
          limit: () => q,
          not: () => q,
          is: () => q,
          in: () => q,
          maybeSingle: async () => ({ data: rows()[0] || null, error: null }),
          single: async () => ({ data: rows()[0] || null, error: null }),
          then: (resolve: (r: unknown) => unknown) =>
            Promise.resolve({ data: rows(), error: null }).then(resolve),
        };
        return q;
      },
    },
  };
}
export async function changePersonalPrep(
  id: string,
  revision: number,
  command: PersonalPrepCommand,
) {
  const state = store(),
    old = state.personal[id] || {
      revision: -1,
      state: seededPrep(state.trips.find((t: { id: string }) => t.id === id)!)
        .state,
    };
  if (revision !== old.revision)
    return { error: "Personal prep changed. Reload before saving." };
  const snapshot = {
    revision: revision + 1,
    state: applyPersonalPrep(
      old.state,
      command,
      state.trips.find((t: { id: string }) => t.id === id)!,
    ),
  };
  state.personal[id] = snapshot;
  write(state);
  return { snapshot };
}
export async function saveManagedBooking(_id: string, form: FormData) {
  const data = store(),
    fields = Object.fromEntries(form),
    old = data.bookings.find((b: { id: string }) => b.id === fields.id);
  const row = {
    ...old,
    ...fields,
    trip_id:_id,
    price: fields.price === "" ? null : Number(fields.price),
    finance_revision: (old?.finance_revision || 0) + 1,
  } as ManagedBooking;
  data.bookings = data.bookings
    .filter((b: { id: string }) => b.id !== row.id)
    .concat(row);
  write(data);
  return { id: String(row.id) };
}
export async function removeManagedBooking(id: string, item: { id: string }) {
  const data = store();
  data.bookings = data.bookings.filter(
    (b: { id: string; trip_id: string }) =>
      b.id !== item.id || b.trip_id !== id,
  );
  write(data);
  return {};
}
export async function changeItinerary(trip: string, command: ItineraryCommand) {
  const data = store();
  if (command.op === "save") {
    const v = command.input;
    const old = data.segments.find((s: { id: string }) => s.id === v.id);
    data.segments = data.segments
      .filter((s: { id: string }) => s.id !== v.id)
      .concat({
        ...overviewSegment(),
        ...old,
        id: v.id,
        trip_id: trip,
        title: v.title,
        notes: v.notes,
        kind: "activity",
        status: "planned",
        start_date: v.day,
        end_date: v.day,
        timezone: "Asia/Bangkok",
        local_time: v.start,
        position: 0,
        destination_id: v.destination,
        itinerary_revision: (old?.itinerary_revision || 0) + 1,
      });
    write(data);
    return { id: v.id };
  }
  if (command.op === "add-idea") {
    const idea = data.ideas.find((s: { id: string }) => s.id === command.id);
    if (!idea || idea.accepted_segment_id) return { error: "Already added" };
    const id = crypto.randomUUID();
    idea.accepted_segment_id = id;
    data.segments.push({
      ...overviewSegment(),
      id,
      trip_id: trip,
      title: idea.title,
      notes: idea.note,
      kind: "activity",
      status: "planned",
      start_date: command.day,
      end_date: command.day,
      local_time: "",
      timezone: "Asia/Bangkok",
      position: 0,
      destination_id: command.destination,
      itinerary_revision: 0,
    });
    write(data);
    return { id };
  }
  if (command.op === "delete")
    data.segments = data.segments.filter(
      (s: { id: string }) => s.id !== command.id,
    );
  write(data);
  return {};
}
export async function saveTripDraft(
  id: string,
  revision: number,
  value: unknown,
) {
  const input = tripBasicsSchema.parse(value);
  const data = store(),
    old = data.trips.find((t: { id: string }) => t.id === id);
  const draft = {
    ...old,
    id,
    owner_id: "v3-owner",
    name: input.name,
    start_date: input.start_date,
    end_date: input.end_date,
    timezone: input.destinations[0].timezone,
    style: "Comfort",
    currency: "EUR",
    travelers: 1,
    budget: null,
    creation_state: "draft" as const,
    draft_data: { destinations: input.destinations },
    draft_step: 2,
    draft_revision: revision + 1,
    updated_at: new Date().toISOString(),
  };
  data.trips = data.trips
    .filter((t: { id: string }) => t.id !== id)
    .concat(draft);
  write(data);
  return { draft };
}
export async function finalizeTripDraft(input: ReviewInput) {
  const data = store(),
    draft = data.trips.find((t: { id: string }) => t.id === input.id);
  if (!draft) return { error: "Draft missing" };
  draft.creation_state = "finalized";
  draft.draft_revision = (draft.draft_revision || 0) + 1;
  write(data);
  return {
    id: draft.id,
    revision: draft.draft_revision,
    style: "Balanced",
    theme: "Default",
    finalized: true,
  };
}
export async function collectionRequest(
  body: FormData | Record<string, unknown>,
) {
  const data = store();
  if (body instanceof FormData)
    return { error: "Uploads disabled in this visual fixture" };
  if (body.action === "advance") return { advanced: true };
  if (body.action === "save") {
    const entry = {
      ...body,
      revision: Number(body.revision) + 1,
      updated_at: new Date().toISOString(),
      method: "manual",
      extraction: { status: "not_requested", warnings: [], evidence: {} },
      source: null,
    } as unknown as CollectionEntry;
    data.entries = data.entries
      .filter((e: { id: string }) => e.id !== entry.id)
      .concat(entry);
    write(data);
    return { entry };
  }
  return {};
}
export async function logout() {}
export function navigate(url: string) {
  router().push(url);
}
export { ids };
