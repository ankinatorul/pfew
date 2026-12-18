import { z } from "zod";
import type { Trip } from "./domain";
import { normalizedTitle } from "./readiness";

export const packingCategories = [
  "Clothes",
  "Toiletries",
  "Accessories",
  "Electronics",
  "Health",
  "Travel essentials",
];
const name = z.string().trim().min(1).max(200);
export const personalItemSchema = z.object({
  id: z.uuid(),
  title: name,
  category: z.string().trim().min(1).max(100),
  packed: z.boolean(),
});
export const personalReminderSchema = z.object({
  id: z.uuid(),
  title: name,
  due: z.iso.date().nullable(),
  done: z.boolean(),
});
export const suggestionDecisionSchema = z.object({
  key: z.string().min(1).max(500),
  evidence: z.string().max(8000),
  status: z.enum(["completed", "dismissed"]),
});
export const personalPrepSchema = z.object({
  initialized: z.boolean(),
  categories: z.array(z.string().trim().min(1).max(100)).min(1).max(50),
  items: z.array(personalItemSchema).max(1000),
  reminders: z.array(personalReminderSchema).max(500),
  decisions: z.array(suggestionDecisionSchema).max(1000),
});
export type PersonalPrepState = z.infer<typeof personalPrepSchema>;
export type PersonalPackingItem = z.infer<typeof personalItemSchema>;
export type PersonalReminder = z.infer<typeof personalReminderSchema>;
export type PrepSnapshot = { revision: number; state: PersonalPrepState };
export type PrepResult = { snapshot?: PrepSnapshot; error?: string };
export const personalPrepCommand = z.discriminatedUnion("op", [
  z.object({ op: z.literal("initialize") }),
  z.object({ op: z.literal("item"), item: personalItemSchema }),
  z.object({ op: z.literal("remove-item"), id: z.uuid() }),
  z.object({
    op: z.literal("category"),
    title: z.string().trim().min(1).max(100),
  }),
  z.object({
    op: z.literal("extras"),
    keys: z.array(z.string().max(50)).max(20),
  }),
  z.object({ op: z.literal("reminder"), reminder: personalReminderSchema }),
  z.object({ op: z.literal("remove-reminder"), id: z.uuid() }),
  z.object({ op: z.literal("decision"), decision: suggestionDecisionSchema }),
  z.object({ op: z.literal("restore"), key: z.string().min(1).max(500) }),
]);
export type PersonalPrepCommand = z.infer<typeof personalPrepCommand>;
export function emptyPersonalPrep(): PersonalPrepState {
  return {
    initialized: false,
    categories: [...packingCategories],
    items: [],
    reminders: [],
    decisions: [],
  };
}
export type PackingExtra = {
  key: string;
  title: string;
  category: string;
  reason: string;
};
export function packingExtras(trip: Trip): PackingExtra[] {
  // Saved themes describe the traveler's intent, not verified climate or sockets.
  const locations = trip.draft_data?.destinations;
  const countries = Array.isArray(locations)
    ? [
        ...new Set(
          locations
            .flatMap((location) =>
              typeof location?.id === "string"
                ? [location.id.split(":")[1]]
                : [],
            )
            .filter(Boolean),
        ),
      ]
    : [];
  if (
    trip.theme === "Tropical" ||
    countries.some((code) => ["SG", "TH", "ID", "MV"].includes(code))
  )
    return [
      {
        key: "spf",
        title: "SPF",
        category: "Toiletries",
        reason:
          "Optional for your saved destination or trip theme; check the conditions for your dates.",
      },
      {
        key: "repellent",
        title: "Insect repellent",
        category: "Health",
        reason:
          "Consider for your planned activities; local conditions are not verified.",
      },
      {
        key: "swimwear",
        title: "Swimwear",
        category: "Clothes",
        reason: "If swimming is part of your plans.",
      },
    ];
  if (trip.theme === "Ski" || trip.theme === "Mountain")
    return [
      {
        key: "layers",
        title: "Warm layers",
        category: "Clothes",
        reason:
          "For your saved trip theme; check the forecast and planned activities.",
      },
    ];
  return [];
}
export function applyPersonalPrep(
  current: PersonalPrepState,
  command: PersonalPrepCommand,
  trip: Trip,
): PersonalPrepState {
  const state = structuredClone(current);
  const sameTitle = (a: string, b: string) =>
    normalizedTitle(a) === normalizedTitle(b);
  switch (command.op) {
    case "initialize":
      if (!state.initialized) {
        // Only this explicit marker controls seeding, never item count.
        state.initialized = true;
        for (const [title, category] of [
          ["Shirts", "Clothes"],
          ["Underwear", "Clothes"],
          ["Socks", "Clothes"],
          ["Toothbrush", "Toiletries"],
          ["Toothpaste", "Toiletries"],
          ["Deodorant", "Toiletries"],
          ["Charger", "Electronics"],
        ])
          if (!state.items.some((i) => sameTitle(i.title, title)))
            state.items.push({
              id: crypto.randomUUID(),
              title,
              category,
              packed: false,
            });
      }
      break;
    case "category":
      if (!state.categories.some((c) => sameTitle(c, command.title)))
        state.categories.push(command.title);
      break;
    case "item": {
      if (!state.categories.includes(command.item.category))
        throw new Error("Choose a saved category.");
      if (
        state.items.some(
          (i) =>
            i.id !== command.item.id && sameTitle(i.title, command.item.title),
        )
      )
        throw new Error("This item is already on your list.");
      const index = state.items.findIndex((i) => i.id === command.item.id);
      if (index < 0) state.items.push(command.item);
      else state.items[index] = command.item;
      break;
    }
    case "remove-item":
      state.items = state.items.filter((i) => i.id !== command.id);
      break;
    case "extras":
      for (const extra of packingExtras(trip).filter((e) =>
        command.keys.includes(e.key),
      ))
        if (!state.items.some((i) => sameTitle(i.title, extra.title)))
          state.items.push({
            id: crypto.randomUUID(),
            title: extra.title,
            category: extra.category,
            packed: false,
          });
      break;
    case "reminder": {
      if (
        state.reminders.some(
          (r) =>
            r.id !== command.reminder.id &&
            sameTitle(r.title, command.reminder.title),
        )
      )
        throw new Error("This reminder is already saved.");
      const index = state.reminders.findIndex(
        (r) => r.id === command.reminder.id,
      );
      if (index < 0) state.reminders.push(command.reminder);
      else state.reminders[index] = command.reminder;
      break;
    }
    case "remove-reminder":
      state.reminders = state.reminders.filter((r) => r.id !== command.id);
      break;
    case "decision":
      state.decisions = state.decisions.filter(
        (d) => d.key !== command.decision.key,
      );
      state.decisions.push(command.decision);
      break;
    case "restore":
      state.decisions = state.decisions.filter((d) => d.key !== command.key);
      break;
  }
  return personalPrepSchema.parse(state);
}
