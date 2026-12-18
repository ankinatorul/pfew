# Batch 02 — Upcoming Overview & Smart Prep

Implemented locally on 18 December 2026 from `pfew-batch-02-codex.md`. The HTML was an illustrative layout reference; its example trip, reservations and legal statements were not production data. Batch 01 commit `8a6e955` was preserved. The pre-existing untracked `tests/shell-data.test 2.ts` was untouched.

## Result

- Upcoming Overview: compact trip header and existing sharing/people controls, one live countdown, actual due/overdue items, responsive collapsible map, outstanding Prep preview and upcoming saved reservations. Prep and Up next sit side by side on desktop and stack on mobile. Duplicate summary/module cards are removed from upcoming Overview; existing shell navigation retains feature access. Active/past dashboard presenters are unchanged.
- The Overview disclosure defaults open on desktop and closed at mobile widths. Preferences are stored per trip and device class in this browser; blocked browser storage falls back to in-memory choices. Opening mounts the existing MapLibre canvas with all valid destination, booking and saved-place coordinates, and fits their bounds. The full-map link remains separate. Empty/unmapped and partial-read cases keep useful links.
- Prep has Before you go and Packing tabs. Packing stays under Prep selection in upcoming navigation. Personal reminders support create/edit/delete/complete and optional due dates. Failed saves retain typed input.
- Suggestions support review/action, Already sorted, Not relevant and individual restore. Decisions persist by rule/source identity and evidence. Unrelated trip renames do not restore a dismissed suggestion; relevant saved date/source changes can reconsider it.
- Transport checks use the existing ordered destination model, including dated saved destinations. They require consecutive, valid, non-overlapping dated stops, known distinct locations and a handoff no more than one day apart. Matching saved transport resolves a suggestion; undated/overlapping stops and transport with ambiguous endpoints are skipped. The wording describes information added to Pfew. Viewers get read-only transport review links.
- Payment checks require an explicit unpaid/partial status and valid due date, omit cancelled bookings and completed linked reminders, and reuse the booking as their source. Existing linked `prep_tasks` are represented once, without inserting a second reminder. Accommodation checks describe saved nights and explicitly allow nights without accommodation.
- Passport and entry suggestions are neutral check prompts. No nationality, eligibility, visa requirement, validity period, arrival deadline or travel block is inferred. Destination-authority portals for FR, GB, JP, SG and TH were checked on 18 December 2026; other destinations use the existing Research flow. No URLs are generated from place names.
- Personal packing has the six requested categories plus custom categories, item add/edit/move/delete/check/uncheck, collapsible groups and actual progress counts. A seven-item starter is saved once using an initialization marker; deleting items or clearing the list never seeds it again. Optional extras are separately selectable and deduplicated. Curated saved theme/destination rules offer sun/swimming or layer suggestions with conditional wording; unknown weather and electrical compatibility are not asserted. No adapter is suggested without adequate device/origin information. No new AI calls or paid APIs were added.

## Privacy and existing records

Existing packing lists and prep tasks follow shared trip permissions. They are preserved and remain available through **Existing trip packing lists & templates** and **Shared trip checklist**, including their editing, templates and prior tools. Shared-task preview links target their source record; old task-edit deep links are routed back to the shared editor. Existing rows are not silently copied, replaced or made private.

New personal packing, reminders and suggestion decisions live in one owner-private trip/account record. Session-scoped reads explicitly filter the current user as well as the trip. Owners cannot read a collaborator's personal record. Editors and viewers can manage their own private records; they do not gain shared-trip editing rights. Revoked users lose access. Optimistic revisions and a per-trip/account transaction lock reject concurrent stale saves.

## Migration review — prepared, not applied

`supabase/migrations/026_personal_smart_prep.sql` adds `personal_trip_prep` and the session/RLS invoker RPC `save_personal_trip_prep`. It depends on the reviewed foundation/finalization schema and collaboration capability `can_read_trip` from 019. Existing application migrations remain prerequisites for their existing features.

The new table has a trip/user primary key, cascading trip/account foreign keys, bounded JSON state and a revision. RLS requires the current account and current trip access; writes also require a finalized trip. Column grants prevent changing the row's trip/user identity. Anonymous access is revoked. The RPC derives the account from `auth.uid()`, checks the expected revision, and does not use elevated definer access.

No existing tasks, packing, bookings, membership, files, Storage policies or grants are rewritten. The database test compares legacy counts before/after and exercises owner/editor/viewer privacy, cross-trip isolation, forged ownership, stale writes, drafts, revoked and anonymous access. It runs only in an isolated PGlite database.

**Activation dependency:** an administrator must review and apply 026 before new personal state can persist in a connected deployment. Until then the UI reports that personal preparation is unavailable and disables private saves. Existing shared tools remain accessible. No migration or test mutation was applied to connected Supabase.

## Verification

- Full unit/database suite: `npm test -- --maxWorkers=2` — **563 passed, 127 files**. A subsequent targeted run passed 18/18 checks for the final migration grants, shared-task edit links and existing essentials forms.
- `npm run typecheck` and `npm run lint` passed.
- Production build passed. Next.js emitted its pre-existing security upgrade advisory; an advisory-blocked invocation was retried without changing dependencies. Dependency security upgrades remain outside this batch.
- **46 distinct desktop/mobile browser checks** across Batch 01 shell, Batch 02 Prep, upcoming Overview, booking entry points and booking/budget. The final affected rerun passed **20/20**; earlier successful checks cover the other 26. An old booking test selector was updated from removed Overview module cards to Open bookings.
- New browser checks cover both map defaults, saved disclosure choices across remount/device classes/trips, empty maps, dismiss/restore persistence, private reminder persistence, packing seed/deletion/check persistence, trip switching and widths 320/390/768/1440. Unit/database checks cover transport resolution, neutral entry wording, payment deduplication, extras, item moves and private authorization.

Browser fixtures isolate routing, authentication transport and persistence using synthetic local records. The actual shell, sharing panel, Overview, Prep components and MapLibre renderer are used. Map screenshots use a minimal local map style with genuine fixture pin coordinates, rather than external provider tiles. They demonstrate layout and interactions, not connected two-account Supabase behavior. Database isolation is verified separately with RLS tests.

## Screenshots

| View | Desktop | Mobile |
|---|---|---|
| Overview | [desktop](screenshots/batch02/desktop/overview.png) | [mobile](screenshots/batch02/mobile/overview.png) |
| Before you go | [desktop](screenshots/batch02/desktop/prep.png) | [mobile](screenshots/batch02/mobile/prep.png) |
| Packing | [desktop](screenshots/batch02/desktop/packing.png) | [mobile](screenshots/batch02/mobile/packing.png) |

## Changed files

- Route/styles/navigation: `app/trips/[id]/page.tsx`, `app/layout.tsx`, `app/prep.css`, `lib/app-navigation.ts`, `components/prep-navigation.tsx`.
- Overview/map: `components/upcoming-overview.tsx`, `trip-overview.tsx`, `trip-overview-view.tsx`, `trip-map.tsx`; `lib/trip-overview.ts`.
- Prep/persistence: `components/preparation.tsx`, `prep-workspace.tsx`, `essentials/view.tsx`; `lib/smart-prep.ts`, `personal-prep.ts`, `personal-prep-server.ts`; `app/personal-prep-actions.ts`; migration 026.
- Regression coverage: `tests/smart-prep.test.ts`, `personal-prep-actions.test.ts`, `personal-prep-database.test.ts`, `prep-workspace.test.tsx`, `trip-map-canvas.test.tsx`, `trip-overview-view.test.tsx`, `trip-overview-route.test.ts`, `batch01-stage.test.tsx`; browser Batch 02/Overview/booking-entry suites, fixtures, `playwright.config.ts` and the six Batch 02 captures.

No deployment, push, merge, package update or connected database change was performed.
