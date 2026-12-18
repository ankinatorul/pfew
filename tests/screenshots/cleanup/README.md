# Cleanup screenshots

[Open the desktop/mobile gallery](index.html) · [Cleanup inventory and verification](../../APP_CLEANUP_ACCEPTANCE.md)

70 PNG captures of actual production UI with synthetic fixture records: desktop (1440px) and mobile (375px or 390px, depending on the existing suite). Full-page phone captures show fixed navigation at the viewport boundary inside the image. Some captures include long forms below the fold.

| Page / state                         | Desktop                                 | Mobile                                 |
| ------------------------------------ | --------------------------------------- | -------------------------------------- |
| Upcoming overview                    | [PNG](desktop/upcoming-overview.png)    | [PNG](mobile/upcoming-overview.png)    |
| Active overview                      | [PNG](desktop/active-overview.png)      | [PNG](mobile/active-overview.png)      |
| Completed overview                   | [PNG](desktop/completed-overview.png)   | [PNG](mobile/completed-overview.png)   |
| Itinerary                            | [PNG](desktop/itinerary.png)            | [PNG](mobile/itinerary.png)            |
| Bookings                             | [PNG](desktop/bookings.png)             | [PNG](mobile/bookings.png)             |
| Unified Add booking / editor         | [PNG](desktop/booking-editor.png)       | [PNG](mobile/booking-editor.png)       |
| Booking details                      | [PNG](desktop/booking-details.png)      | [PNG](mobile/booking-details.png)      |
| Prep — Before you go                 | [PNG](desktop/prep.png)                 | [PNG](mobile/prep.png)                 |
| Prep — Packing                       | [PNG](desktop/packing.png)              | [PNG](mobile/packing.png)              |
| Prep — existing shared checklist     | [PNG](desktop/shared-prep.png)          | [PNG](mobile/shared-prep.png)          |
| Prep — existing shared packing lists | [PNG](desktop/shared-packing.png)       | [PNG](mobile/shared-packing.png)       |
| Prep — shared packing editor         | [PNG](desktop/packing-edit.png)         | [PNG](mobile/packing-edit.png)         |
| Map                                  | [PNG](desktop/map.png)                  | [PNG](mobile/map.png)                  |
| Documents                            | [PNG](desktop/documents.png)            | [PNG](mobile/documents.png)            |
| Budget                               | [PNG](desktop/budget.png)               | [PNG](mobile/budget.png)               |
| Destinations                         | [PNG](desktop/destinations.png)         | [PNG](mobile/destinations.png)         |
| Destination details                  | [PNG](desktop/destination-details.png)  | [PNG](mobile/destination-details.png)  |
| Stays                                | [PNG](desktop/stays.png)                | [PNG](mobile/stays.png)                |
| Transport                            | [PNG](desktop/transport.png)            | [PNG](mobile/transport.png)            |
| Add plan                             | [PNG](desktop/add-plan.png)             | [PNG](mobile/add-plan.png)             |
| People                               | [PNG](desktop/people.png)               | [PNG](mobile/people.png)               |
| Research                             | [PNG](desktop/research.png)             | [PNG](mobile/research.png)             |
| Saved places                         | [PNG](desktop/places.png)               | [PNG](mobile/places.png)               |
| Trip Check                           | [PNG](desktop/check.png)                | [PNG](mobile/check.png)                |
| Offline                              | [PNG](desktop/offline.png)              | [PNG](mobile/offline.png)              |
| My trips                             | [PNG](desktop/my-trips.png)             | [PNG](mobile/my-trips.png)             |
| Edit trip                            | [PNG](desktop/edit-trip.png)            | [PNG](mobile/edit-trip.png)            |
| Settings                             | [PNG](desktop/settings.png)             | [PNG](mobile/settings.png)             |
| Help                                 | [PNG](desktop/help.png)                 | [PNG](mobile/help.png)                 |
| Contextual More menu                 | [PNG](desktop/more.png)                 | [PNG](mobile/more.png)                 |
| Create a Trip — basics               | [PNG](desktop/create-trip.png)          | [PNG](mobile/create-trip.png)          |
| Create a Trip — bookings             | [PNG](desktop/create-trip-bookings.png) | [PNG](mobile/create-trip-bookings.png) |
| Create a Trip — review               | [PNG](desktop/create-trip-review.png)   | [PNG](mobile/create-trip-review.png)   |
| First-time Welcome (preserved)       | [PNG](desktop/welcome.png)              | [PNG](mobile/welcome.png)              |
| Offline reader — Prep subsections    | [PNG](desktop/offline-reader.png)       | [PNG](mobile/offline-reader.png)       |

The cleanup suite executes the actual trip route and secondary server composition with isolated read/action transports; the other captures come from the existing batch, booking, itinerary, map, packing/document and creation suites. These exercise real components and CSS, without a production fixture route or writes to user data. Captures from older suites were copied here before restoring their historical committed screenshots.

Reproduce the source captures with `npm run test:e2e -- --workers=2`. `cleanup.spec.tsx`, `home-layout.spec.tsx`, `completed-trip-layout.spec.tsx` and the encrypted-copy check in `auth-shell.spec.ts` write directly here; the remaining PNGs are preserved copies of the latest corresponding suite captures (batch02, batch03, phase8, phase10, phase11a-unified, phase7e, trip-map and destinations).

Map fixtures may use a minimal local style with saved coordinates. These images do not validate live provider availability. No image content was edited.
