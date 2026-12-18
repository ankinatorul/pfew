# Batch 03 — In-trip Experience

Implemented locally on 18 December 2026 from `pfew-batch-03-codex.md`, using the HTML as an illustrative layout reference. Existing Batch 01 commit `8a6e955` and all uncommitted Batch 02 work were preserved. Synthetic example content appears only in test fixtures.

## Active Overview

- Compact trip identity, dates, existing authorized sharing/people controls and trip actions. The active view has a local date/day number and a greeting from an unambiguous saved destination, with neutral copy when the destination is unknown or overlapping. It makes no weather or GPS claims and has no countdown or duplicate navigation/summary modules.
- The existing inclusive trip lifecycle still uses the saved trip timezone. Today uses a single valid saved destination's timezone when available, otherwise the trip timezone. Dated saved destinations and dated destination segments both work. Exactly two dated stops sharing an unambiguous handoff can describe a transition; broader overlaps remain neutral.
- The shared minute/resume clock recomputes Today on midnight, focus, visibility resume and page show. Fresh date props recompute context. The shell refreshes server Overview content at a lifecycle transition; it does not refresh an edited booking or itinerary page just because the trip phase changes.
- Today retains the entire local day's list, including earlier activities, untimed plans, overlapping overnight transport and booking commitments. Saved instants and zones determine timing; untimed items keep position order. Flexible plans have no overdue/completion requirement. Existing itinerary editing remains accessible at the relevant day.
- Accommodation check-in and check-out are explicit endpoint events using their actual saved times and zones. Missing/ambiguous times remain unspecified or marked for review. A linked booking suppresses its itinerary copy, while meaningful separate events remain. Current stays appear as supporting records on intervening days rather than recurring Today entries.
- Supporting cards show saved current stay information, a near-future saved reservation when relevant, due shared/personal reminders and the existing trip map. A stay already represented as today's check-in/out is not repeated as a supporting stay. Payment reminders use existing linked records and payment status; no second reminder system or records are created.
- The existing `TripMapCard`/MapLibre implementation and per-trip/device disclosure preferences are reused. Desktop has a wide Today column with supporting cards; mobile stacks them above the existing fixed bottom navigation. Upcoming and past presenters are unchanged.

## Free days and saved inspiration

When no itinerary activity is scheduled, inspiration appears automatically alongside actual booking commitments. It reuses persisted records, without generating recommendations:

1. Single-day unscheduled user activities explicitly associated with the current destination, supported by the existing itinerary editor.
2. Previously saved non-mock AI suggestions with an exact saved destination/day context. Dismissed, accepted, unrelated or undated suggestions are excluded. Existing Today titles and duplicate suggestion titles are deduplicated.

The saved database rows and their destination/day context form the cache. Reloads and More inspiration do not call a provider. More inspiration explicitly reveals additional saved cards. Missing/ambiguous destinations, unavailable sources and empty results have neutral states with Add a plan. Offline users can read loaded plans/ideas and reconnect before adding.

Add to today calls the existing `changeItinerary` action and `change_itinerary` RLS invoker RPC (`save` for an existing user idea, `add-idea` for a saved suggestion). No alternate itinerary store or new write API was introduced. The existing stable suggestion acceptance ID and optimistic activity revisions protect retries/concurrent edits; the UI also prevents simultaneous requests. It refreshes authoritative saved rows after success, instead of constructing a Today entry from a mutation ID. If another collaborator already scheduled the suggestion on another day, the refreshed saved record remains authoritative.

User idea titles, notes, locations and supported categories are retained; scheduling is untimed unless the existing editor subsequently supplies a time. Multi-day legacy ideas remain available in the existing Ideas/itinerary tools and are not rewritten through a single-day editor.

**Remaining provider blocker:** fresh automatic destination recommendations are unavailable. Existing generation paths use sample data or explicit metered live service requests; this task did not authorize a new automatic spending trigger. When no eligible saved source exists, the requested neutral empty state and manual Add a plan flow are used. Enabling fresh automatic generation would require an approved provider/spending decision. No live venues, hours, prices or availability were fabricated.

## Permissions and migrations

The existing authorized trip read and owner/editor/viewer roles are preserved. Viewers can inspect Today, bookings, maps and saved ideas but cannot schedule ideas or edit shared trip data. Existing database/RPC authorization remains authoritative.

Personal reminders are read through Batch 02's explicitly account-and-trip-scoped loader; only that user's reminder subset is serialized. Shared reminders retain existing trip permissions. If migration 026 is unavailable, the active view still works with shared tasks/bookings and simply omits unavailable private reminders.

**No new Batch 03 migration is needed.** The prepared Batch 02 migration 026 remains unapplied by this work. No connected database mutation, migration application, deployment, dependency update, push or merge was performed.

## Verification

- Full unit/database suite: `npm test -- --maxWorkers=2` — **574 passed, 129 files**. Subsequent focused checks passed for final saved-location identifiers, invalid dates, linked transport deduplication, category preservation, guarded additions and authoritative refresh behavior.
- Lint and TypeScript checks passed. Duplicate generated Next declarations were preserved outside the repository before rerunning TypeScript; application/data files were not removed.
- Production build passed. Existing Next.js 16.4.4 security upgrade advisories interrupted initial invocations; unchanged retries completed. A dependency security upgrade is still recommended and remains outside this batch.
- **36/36 desktop/mobile browser checks passed** in the final completed run across Batch 01 shell navigation, Batch 02 Prep, Batch 03 active behavior, active layout, past trips and itinerary editing. The previously stale past-trip test now opens the existing action menu and no longer expects the duplicate navigation removed in Batch 01. A final capture-focused rerun passed 4/4 after switching its harness to fixed Date values with real animation frames, allowing maps to finish rendering before capture.

The tests cover whole-day retention, untimed order, booking-only free days, missing checkout/check-in times, linked copies, overlapping destinations, different timezones, invalid dates, local midnight/resume, phase changes during editing, cached source filtering, explicit addition and reload persistence, offline/errors, viewer controls and viewport widths 320–2560px. Existing isolated SQL suites continue to exercise the reused itinerary RPC and private-state RLS boundaries.

Browser transport/authentication/persistence are isolated with synthetic local records. The actual shell, sharing panel, active presenter, Today list, map disclosure and MapLibre renderer are used. Map screenshots use a minimal local style with fixture coordinates, without external geographic tiles. These screenshots do not prove connected two-account Supabase behavior; database boundaries are tested separately.

## Screenshots

| State | Desktop, 1440px | Mobile, 390px |
|---|---|---|
| Planned day | [desktop](screenshots/batch03/desktop/planned.png) | [mobile](screenshots/batch03/mobile/planned.png) |
| Free day with saved inspiration | [desktop](screenshots/batch03/desktop/free.png) | [mobile](screenshots/batch03/mobile/free.png) |
| Transition day | [desktop](screenshots/batch03/desktop/transition.png) | [mobile](screenshots/batch03/mobile/transition.png) |

## Batch 03 files

- Active presentation and connection: `components/active-overview.tsx`, `components/active-overview-client.tsx`, `components/during-trip-plan.tsx`, `components/trip-overview.tsx`, `components/trip-overview-view.tsx`.
- Context and sources: `lib/during-trip.ts`, `lib/active-inspiration.ts`, `lib/trip-overview.ts`; safe Overview phase refresh in `components/app-shell.tsx`.
- Styling: `app/active-overview.css`, imported by `app/layout.tsx`.
- Tests: `tests/active-overview.test.tsx`, `tests/batch03-active.test.ts`, existing app-shell/during-trip/overview tests; `tests/fixtures/batch03-data.ts`, `tests/fixtures/batch03-browser.tsx`; Batch 03 and active-layout browser suites, past-layout expectations aligned with the existing Batch 01 action menu, and `playwright.config.ts`.
- This acceptance record and the six new captures. Historical captures and Batch 02 captures are preserved separately from the Batch 03 outputs.
