import type { ElementType, ReactNode } from "react";
import { appNavigation } from "../lib/app-navigation";
import type { TripCard } from "../lib/trip-collection";
import { shortTripDates } from "../lib/trip-navigation";
import { ActiveTripSwitcher } from "./active-trip-switcher";
import { MobileNavigation } from "./mobile-navigation";
import { Sidebar } from "./sidebar";
export function AppShellView({
  children,
  trips,
  activeTrip,
  unavailable = false,
  pathname,
  view,
  day,
  onTripChange,
  LinkComponent = "a",
  now,
}: {
  children: ReactNode;
  trips: TripCard[];
  activeTrip: TripCard | null;
  unavailable?: boolean;
  pathname: string;
  view: string;
  day: string | null;
  accountMenu?: ReactNode;
  onTripChange?: (id: string) => void;
  LinkComponent?: ElementType;
  now?: Date;
}) {
  const navigation = appNavigation(activeTrip, pathname, view, day, now);
  const create = pathname === "/trips/new";
  const showEdit =
    activeTrip &&
    pathname.startsWith("/trips/") &&
    pathname !== "/trips/new" &&
    view === "hub";
  return (
    <div className={"app-shell" + (create ? " app-creating" : "")}>
      <a className="app-skip-link sr-only" href="#workspace-content">
        Skip to content
      </a>
      <Sidebar
        trips={trips}
        activeTrip={activeTrip}
        unavailable={unavailable}
        {...navigation}
        onTripChange={onTripChange}
        LinkComponent={LinkComponent}
      />
      <div className="app-workspace">
        <main className="app-main" id="workspace-content" tabIndex={-1}>
          <header className="app-header">
            <LinkComponent
              className="mobile-brand"
              href={activeTrip ? `/trips/${activeTrip.id}?view=hub` : "/"}
            >
              pfew.
            </LinkComponent>
            {create ? (
              // A new trip is its own focused flow: no other trip's switcher.
              <span className="app-create-title">New trip</span>
            ) : (
              <div className="app-mobile-switcher">
                <ActiveTripSwitcher
                  trips={trips}
                  activeTrip={activeTrip}
                  unavailable={unavailable}
                  onChange={onTripChange}
                />
              </div>
            )}
            <span className="date-label">
              {activeTrip &&
              !create &&
              view === "hub" &&
              activeTrip.lifecycle === "upcoming"
                ? shortTripDates(activeTrip.start_date, activeTrip.end_date)
                : ""}
            </span>
            {create ? (
              <LinkComponent
                className="secondary header-action button"
                href={
                  activeTrip ? `/trips/${activeTrip.id}?view=hub` : "/trips"
                }
              >
                Close
              </LinkComponent>
            ) : showEdit &&
              (!activeTrip.shared || activeTrip.role === "editor") ? (
              <LinkComponent
                className="secondary header-action button"
                href={`/trips/${activeTrip.id}?view=hub&panel=edit`}
              >
                Edit trip
              </LinkComponent>
            ) : null}
          </header>
          <div id="content">{children}</div>
        </main>
        {!create && (
          <MobileNavigation {...navigation} LinkComponent={LinkComponent} />
        )}
      </div>
    </div>
  );
}
