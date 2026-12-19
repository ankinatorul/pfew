// Historical batch UI assertions, retained for reference and isolated legacy modules.
// These expect the retired presentation and are not the current V3 acceptance gate.
import { defineConfig } from "@playwright/test";
import current from "./playwright.config";
export default defineConfig({
  ...current,
  testMatch: [
    "**/navigation-layout.spec.tsx",
    "**/batch01-shell.spec.tsx",
    "**/batch02-prep.spec.tsx",
    "**/batch03-active.spec.tsx",
    "**/cleanup.spec.tsx",
    "**/home-layout.spec.tsx",
    "**/trip-overview-layout.spec.tsx",
    "**/trip-management.spec.tsx",
    "**/during-trip-layout.spec.tsx",
    "**/completed-trip-layout.spec.tsx",
    "**/trip-basics.spec.tsx",
    "**/booking-collection.spec.tsx",
    "**/trip-review.spec.tsx",
    "**/itinerary.spec.tsx",
    "**/booking-budget.spec.tsx",
    "**/booking-entry-points.spec.tsx",
    "**/packing-documents.spec.tsx",
    "**/collaboration.spec.tsx",
    "**/destinations.spec.tsx",
  ],
});
