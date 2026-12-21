// Client-safe itinerary constants, schema and types. Kept apart from
// lib/itinerary so client components do not bundle the Temporal polyfill.
import { z } from "zod";
import type { Segment } from "./domain";
export const activityCategories = [
  "Sightseeing",
  "Food & Drink",
  "Adventure",
  "Relaxation",
  "Shopping",
  "Transportation",
  "Other",
] as const;
export type ItineraryActivity = Segment & {
  itinerary_revision?: number;
  activity_category?: string | null;
  completed_at?: string | null;
  destination_location_id?: string | null;
};
export type ItineraryIdea = {
  id: string;
  title: string;
  note: string;
  category: string;
  source: "ai" | "mock";
  dismissed: boolean;
  accepted_segment_id: string | null;
  context?: {
    day?: string;
    destination?: string;
    destination_id?: string;
    request_id?: string;
  };
};
export const activityInput = z
  .object({
    id: z.uuid(),
    revision: z.number().int().nonnegative(),
    title: z.string().trim().min(1, "Give your activity a name.").max(200),
    day: z.iso.date(),
    start: z.union([
      z.literal(""),
      z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    ]),
    end: z.union([
      z.literal(""),
      z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    ]),
    location: z.string().trim().max(500),
    notes: z.string().max(4000),
    category: z.union([z.literal(""), z.enum(activityCategories)]),
    destination: z.string().max(2048),
  })
  .refine((v) => !v.end || (!!v.start && v.end > v.start), {
    message: "Choose an end time after the start time, on the same day.",
    path: ["end"],
  });
export type ActivityInput = z.infer<typeof activityInput>;
export type ItineraryCommand =
  | { op: "save"; input: ActivityInput }
  | { op: "delete" | "complete"; id: string; revision: number }
  | { op: "reorder"; day: string; order: { id: string; revision: number }[] }
  | {
      op: "add-idea" | "dismiss-idea";
      id: string;
      day: string;
      destination: string;
    }
  | { op: "unlink"; id: string; segment: string };
export type ItineraryResult = { error?: string; id?: string; message?: string };
