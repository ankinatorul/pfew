# Pfew V3 implementation and POC navigation review

Prepared and verified locally. The user subsequently authorized committing and pushing to `main`. No manual deployment, application database migration or live data mutation was performed.

## Visual evidence

- [Side-by-side gallery](screenshots/v3/index.html): original HTML beside actual application components at **1440 × 900**, **390 × 844**, and **320 × 844**.
- Screens: Upcoming Overview; active planned, free and transit Overview; completed Overview; Itinerary; Bookings; shared manual booking editor; Prep; Packing; upcoming and active More; Map; My Trips; all three Create Trip steps.
- [Before/after More](screenshots/poc-architecture/index.html). The before captures use the earlier desktop/mobile test viewports; the after captures use the requested V3 viewports.
- Additional actual-component screenshots cover sharing, Edit trip, Account, the geographic map and the offline reader.
- Original files are preserved byte-for-byte in [desktop.html](references/v3/desktop.html) and [mobile.html](references/v3/mobile.html). Their scripts and demonstration records are test assets; production does not import them.
- The raw More reference includes preview scenarios. `*-original.png` preserves those captures. Paired comparisons omit that demonstration section only, as requested.

The comparison harness renders production React components and the real trip route composition, with isolated storage/read/action transports and sample records. Authentication, SQL/RLS and server actions have separate regression coverage. It does **not** represent a signed-in session against your live Supabase data.

## Extracted design values

| Element        | Approved values implemented                                                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typography     | `15px Manrope, Arial, sans-serif`; bold headings 30 / 22.5 / 17.55px; mobile active hero 25px; field labels 13px / 600, field text 13px / 400                                                                                                                                                                         |
| Font loading   | Prototypes declare Manrope but contain no font import or font face. Chromium platform-font inspection confirmed locally installed Manrope here. The app explicitly loads the existing Manrope 400/600/700/800 assets for consistent availability. Platform-font results and measured geometry are beside the gallery. |
| Palette        | Page `#f6f6f8`; ink `#22252b`; muted `#666b76`; cobalt `#435bc9`; lime `#e0f57b`; lavender `#d9b4ef`; pink `#f0c7e9`                                                                                                                                                                                                  |
| Surfaces       | White cards, 1px `#e4e4ea` border, 16px radius, 20px padding, 16px vertical margin; 10px button radius; pill radius 999px                                                                                                                                                                                             |
| Desktop shell  | Fixed cobalt sidebar 230px; sidebar padding 24px; full-width main canvas, margin-left 230px and padding 28px                                                                                                                                                                                                          |
| Mobile shell   | Breakpoint 700px; canvas max-width 390px, padding 16px 16px 90px; contextual five-item bottom navigation with safe-area padding                                                                                                                                                                                       |
| Booking editor | Right drawer 480px / full height, padding 24px; mobile max-width 390px and padding 18px 16px; paired fields collapse at 360px                                                                                                                                                                                         |

`app/globals.css` contains shared tokens. `app/workspace.css` replaces the conflicting workspace styles; `app/public.css` scopes the retained public presentation. The first-trip Welcome keeps its existing content, typography and local visual values. The existing map renderer keeps its own stylesheet.

## Before → after route inventory

For trip routes below, the prefix is `/trips/:id`. All reads still use authenticated access and existing authorization checks.

| Before route / entry                                                            | After                                                                                                                       |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/` returning-traveler Home                                                     | Selected trip Overview. First-trip Welcome preserved.                                                                       |
| `/trips` collection                                                             | My Trips with V3 trip cards; functional search and filters retained in disclosure.                                          |
| `/trips/new?draft=…&step=…` old basics/collection/review                        | V3 basics → destinations → bookings and Create my trip. Existing private draft revisions, recovery and finalization remain. |
| `?view=hub` old trip header / actions / dashboard cards                         | Lifecycle Overview with selector in the shell, countdown or active day or completed recap.                                  |
| `?view=itinerary` old controls and repeated navigation                          | Compact day strip, timeline, existing activity editor and contextual saved/AI suggestions.                                  |
| `?view=bookings` old summary/review surfaces                                    | Category filters, booking rows, shared editor, costs/payment and per-booking files/privacy.                                 |
| `?view=prep` / `?view=packing`                                                  | Two legitimate Prep subsections, using existing private state and commands.                                                 |
| `?view=prep&group=shared` / `?view=packing&group=shared`                        | Existing shared checklist, lists and templates retained inside Prep.                                                        |
| Prep/Packing `&edit=:legacyRecord`                                              | Redirect to the corresponding shared subsection; record edit ID retained.                                                   |
| `?view=more` old overflow toolset                                               | Six rows: displaced Map/Prep, Share trip, Edit trip, My Trips, Create a trip, Account.                                      |
| `?view=map`                                                                     | Existing functional geographic map, selection, destination ordering and responsive sheet.                                   |
| `?view=budget`                                                                  | Redirect to Bookings. Standalone budget UI retired; records and reusable business logic preserved.                          |
| `?view=documents`                                                               | Redirect to Bookings. Attached files and privacy controls are available on relevant bookings. Storage is preserved.         |
| `?view=ideas`                                                                   | Redirect to Itinerary with contextual suggestions open.                                                                     |
| `?view=research`, `?view=check`, `?view=smart-prep`, `?view=smartprep`          | Redirect to Prep; relevant official-source actions remain contextual.                                                       |
| `?view=destinations`, `?view=settings`                                          | Redirect to Overview with Edit trip modal. Editors retain capability-gated access; viewers cannot edit.                     |
| `?view=people`                                                                  | Redirect to Share trip modal. Membership/link management remains.                                                           |
| `?view=stays`                                                                   | Redirect to Bookings with Stays filter and booking edit ID retained.                                                        |
| `?view=transport`                                                               | Redirect to Itinerary.                                                                                                      |
| `?view=places`, `?view=favourites`, `?view=favorites`                           | Redirect to Map.                                                                                                            |
| `?view=add`                                                                     | Redirect to contextual Itinerary plan editor; destination edits go to Edit trip.                                            |
| `?view=import`                                                                  | Redirect to the unified Bookings editor, preserving edit ID and day.                                                        |
| `?view=reminders`, `?view=prep&group=reminders`                                 | Redirect to shared Prep, preserving task edit ID.                                                                           |
| `?view=offline`, `?view=customize`, unknown trip views                          | Redirect to Overview. Existing offline copies remain manageable from Account.                                               |
| `/profile`, `/profile/checks`, `/help`                                          | Account, existing setup checks, Help & Support. No standalone file listing.                                                 |
| `/login`, `/auth/callback`, `/setup`, `/join/:token`, `/invites/:token`, errors | Existing authentication, invitation, setup and error boundaries preserved.                                                  |
| Existing data/import/file/research APIs                                         | Preserved; retiring a screen does not delete endpoints, tables, files or authorization rules.                               |

## Removed and retained UI

Removed the legacy More toolset, standalone retired-section links, duplicate trip navigation pills, repeated trip names/breadcrumbs, legacy Trip Actions, redundant booking summaries and the separate creation review/success presentation. Returning travelers use the selected trip directly. Booking payment information and attachment access remain with bookings. Destination editing lives in Edit trip.

Removed the unused workspace CSS files after checking imports: `shell.css`, `trip-overview.css`, `create-trip.css`, `itinerary.css`, `booking-budget.css`, `packing-documents.css`, `sharing.css`, `destinations.css`, `prep.css`, `active-overview.css`. Historical reference documents and reusable model/action code are retained.

Intentionally retained tabs/filters: Prep's Before you go/Packing, booking category filters, itinerary day selectors, My Trips search/stage/access filters, and functional map controls. These control a subsection or data view, not duplicate primary navigation.

Principal affected components: AppShell/View, Sidebar, MobileNavigation, ActiveTripSwitcher, MoreView, TripDashboard/Overview variants, TripTimeline, ItineraryView, BookingManager, BookingCollection/Client, shared BookingEditor and SimpleBookingFields, PrepWorkspace/Checklist, TripBasicsForm, TripEdit/Destinations, ShareTripPanel, TripCollection and booking file privacy. Route compatibility is centralized in `lib/trip-navigation.ts`; contextual navigation is centralized in `lib/app-navigation.ts`.

Transit suggestions use only already-saved ideas with the current day and an explicit saved destination. They reuse the existing add-to-itinerary command; no AI request or fabricated activity is created on render.

## Verification

- `npm test -- --maxWorkers=2`: 561 tests / 129 files passed. The unrestricted parallel run hit the existing 5-second PostgreSQL WASM startup timeout; the isolated test passed, and the complete bounded-concurrency run passed without changing assertions or timeouts.
- `npm run lint`: passed with no warnings.
- `npm run typecheck`: source checks passed. macOS-created duplicate generated route type files were preserved outside the repository when they caused duplicate `LayoutProps`; no TypeScript source/config workaround was introduced.
- `npm run test:e2e -- --workers=1`: 31 checks passed; three duplicate screenshot jobs intentionally skipped because the desktop project captures all three requested viewports. Covers 51 side-by-side comparisons, sharing/editing/account access, compact day navigation, and the shared save flows.
- `npm run build`: passed on the unchanged retry after the existing Next.js 16.4.4 security-advisory interruption. Compilation, typechecking, route generation and optimization passed. The existing dependency advisory remains; no package upgrade was included.
- Final V3 visual/interaction subset after the last presentation correction: 7 checks passed, including all 51 refreshed comparisons.
- `git diff --check`: passed.

The current browser gate covers the approved V3 journeys, authentication/private API boundaries, offline cache preservation, location search/manual points and real MapLibre interactions/failure states. Pre-V3 browser presentation suites are retained in `playwright.legacy.config.ts`; their retired navigation expectations are superseded by the V3 suite, rather than represented as passing current acceptance tests. Unit and database regression coverage remains in the normal test command.

## Remaining deviations and review limits

- **Geographic map:** preserved as requested. It has real map controls, geographic pins and ordering rather than the prototype schematic. Paired screenshots use a deterministic empty basemap style while running the actual MapLibre canvas and geographic coordinates; geographic labels/tiles are not claimed to match the schematic.
- **Data-driven content:** Prep titles, ordering, completed decisions, due dates, bookings, destination names and Tomorrow reflect saved data and existing rules. The fixture extends the second stay through Jan 16 to avoid an artificial accommodation gap, so that visible booking end date differs from the original sample. No sample values are embedded in production.
- **Functional states:** disabled controls, permissions, offline errors, date validation, dirty-form protection, confirmation files and review controls can add conditional content absent from the demonstration. Empty/manual editor captures match the approved compact form. Existing bookings can reveal optional location details and file tools.
- **Edit trip and Account:** real destination editing/reordering (including dated stops), ownership-sensitive deletion, sharing/member controls, Google account identity, sign-out, setup/help and cached-download management replace the prototype's demonstration-only controls. Supplemental screenshots show these real interfaces; they are not claimed to be identical to demo dialogs.
- **Fonts and browser controls:** the reference uses a locally installed Manrope while the app uses bundled Manrope. Small glyph/antialiasing and native date/select differences remain platform-dependent. A programmatically opened prototype editor can show a focus ring that a pointer-opened app drawer does not. Destination search retains its provider attribution, adding a small credit line absent from the sample.
- **Live verification:** no live Google sign-in, paid provider request, real collaborator invitation or write to the connected database was made. Server/action/database tests and isolated component journeys cover those safeguards; real account integration still needs review in your signed-in browser.

This is a visual-review handoff, not a claim of unconditional pixel parity or production deployment readiness.
