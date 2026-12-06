# Batch 01 — App Shell V2

Implemented locally on 4 December 2026 using `pfew-batch-01-codex.md` as the functional specification and `pfew-app-shell-v2.html` only as an architecture reference. No prototype dashboard cards, greetings, final copy or typography system were copied.

## Behavior

- One contextual trip navigation in the existing cobalt sidebar and mobile bottom bar. Upcoming: Overview, Itinerary, Bookings, Prep, More. Active/past: Overview, Itinerary, Bookings, Map, More. Lime selection, Manrope, page canvases, themes and existing dashboard content remain.
- More includes the displaced Map/Prep destination, Documents, Budget, Packing, Destinations, Stays, Transport, Ideas, Trip Check, Research, People, Offline, Smart Add and Saved places. My Trips, the existing Create a Trip shortcut, Settings and Help remain accessible. Mobile account menu contains My Trips, Create a Trip, Settings, Help & Support and existing sign-out.
- Selecting a trip opens that trip's Overview and discards the previous route's record/day parameters. Deep links, explicit saved selection and user-scoped active-trip storage remain authoritative. Root Home opens Overview for upcoming/active selections; first-time welcome and existing past-trip Home access remain. An explicitly saved past-trip Home selection is synchronized to its existing Home query rather than showing another trip's data.
- Stage uses the existing inclusive trip-local calendar-date helper and overall trip dates. The shared clock reevaluates at minute/midnight boundaries, focus, visibility resume and page show; fresh trip props reevaluate date edits. Clock changes update navigation and header status without redirecting or remounting an edited trip page.
- Overview retains the full trip header and existing authorized collaborator avatars/details. Its overflow contains Edit trip and Manage destinations for permitted editors, and Share trip/Manage travelers for the owner. Sharing still uses the existing drawer/actions/RLS. Duplicate primary trip pills and the My Trips breadcrumb were removed. Other pages retain their own titles/actions.
- Prep links Checklist, Packing and Reminders to existing routes and records. Checklist and reminders reuse the same `prep_tasks` data and actions: there is no second reminder system or schema to classify a separate reminder collection. Existing packing/document reminder interfaces, checked states and uploads are unchanged. Existing optional suggestions remain where previously implemented; no new smart suggestions, starter content or destination-specific requirements were added.

## Files

- Navigation and context: `lib/app-navigation.ts`, `lib/use-trip-clock.ts`; `components/app-shell.tsx`, `app-shell-view.tsx`, `sidebar.tsx`, `mobile-navigation.tsx`, `navigation-link.tsx`, `account-menu.tsx`; scoped additions in `app/shell.css`.
- Overview header: `components/trip-overview-view.tsx`, `trip-overview.tsx`, `trip-header-timing.tsx`, `share-trip.tsx`, `share-trip-client.tsx`, `share-trip-panel.tsx`; read-only timing metadata in `lib/trip-overview.ts`.
- Duplicate navigation removal and Prep grouping: `app/trips/[id]/page.tsx`, `components/booking-manager.tsx` (header only), `itinerary-view.tsx`, `essentials/view.tsx`, `prep-navigation.tsx`; Map's own heading in `trip-map.tsx`. Booking fields, booking actions, destination management, database schema and permissions were not changed.
- Regression expectations updated to navigate through the shell; new stage/clock tests, isolated shell/router fixtures and browser suite.

## Verification

- Full unit and isolated database suite: **549 passed, 123 files** (`npm test -- --maxWorkers=2`).
- Targeted browser suites: **42 passed**, desktop/mobile. Covers real shell navigation, actual sharing/people controls, upcoming/active/past trip switching, displaced features in More, account menu, first-time/past-only contexts, long names, narrow widths, keyboard/Escape, back/forward, midnight/resume without losing edited input, refreshed dates, existing booking flows, itinerary and map booking links, and budget interactions.
- TypeScript: passed after moving generated duplicate Next route declarations out of `.next`. The generated declarations were preserved in a temporary directory; no application/data files were deleted.
- Production build: passed on retry after the existing Next.js security/upgrade advisory. No dependency upgrade was made.
- Early checks timed out while loading cold local dependencies; final results above come from completed reruns. Final lint/build confirmation is recorded below.

Browser data, profiles and sharing memberships are synthetic test fixtures. Router transport, authentication transport, server mutation actions and map canvas are isolated/mocked. No write-based test used connected live Supabase. These screenshots do not prove live two-account authorization beyond the existing isolated RLS regressions.

## Screenshots

| Stage | Desktop | Mobile (390px) |
|---|---|---|
| Upcoming | `screenshots/batch01/desktop/upcoming.png` | `screenshots/batch01/mobile/upcoming.png` |
| Active | `screenshots/batch01/desktop/active.png` | `screenshots/batch01/mobile/active.png` |
| Past | `screenshots/batch01/desktop/past.png` | `screenshots/batch01/mobile/past.png` |

The screenshots render the existing TripOverviewView content. New production dashboard layouts, prototype hero sections and fictional trip records were not introduced.

## Decisions and safety

The proposed fallback does not conflict with current behavior: existing code already selects an active trip first, then nearest upcoming, then past access. That policy was retained. Missing/invalid legacy dates remain unknown; Prep and More keep features reachable without inventing dates. No additional product decision or migration is required.

No migration, live data write, deployment, push or merge was performed. No dependencies or environment variables were changed. The pre-existing untracked duplicate `tests/shell-data.test 2.ts` remains untouched. Stop for review.

## Final confirmation

`npm run lint`, `npm run typecheck`, `npm test -- --maxWorkers=2` (549/549), the four targeted browser suites (42/42), and `npm run build` all completed successfully. Initial dependency-load timeouts and the existing Next.js advisory were resolved by completed reruns; no package upgrade was performed. No outstanding implementation blocker or conflicting selection decision was found. All database migrations remain unapplied by this task.
