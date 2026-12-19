import type { ElementType } from "react";
import type { NavigationLink as NavigationItem } from "../lib/app-navigation";
import type { TripCard } from "../lib/trip-collection";
import { ActiveTripSwitcher } from "./active-trip-switcher";
import { NavigationLink } from "./navigation-link";
export function Sidebar({
  trips,
  activeTrip,
  unavailable,
  primary,
  moreLink,
  collection,
  onTripChange,
  LinkComponent = "a",
}: {
  trips: TripCard[];
  activeTrip: TripCard | null;
  unavailable: boolean;
  primary: NavigationItem[];
  moreLink: NavigationItem;
  collection: NavigationItem;
  utility?: NavigationItem[];
  more?: NavigationItem[];
  onTripChange?: (id: string) => void;
  LinkComponent?: ElementType;
}) {
  return (
    <aside className="app-sidebar" aria-label="Travel workspace">
      <LinkComponent
        className="app-logo"
        href={activeTrip ? `/trips/${activeTrip.id}?view=hub` : "/"}
        aria-label={activeTrip ? "Pfew overview" : "Pfew home"}
      >
        pfew<span>.</span>
      </LinkComponent>
      <ActiveTripSwitcher
        trips={trips}
        activeTrip={activeTrip}
        unavailable={unavailable}
        onChange={onTripChange}
      />
      <nav aria-label="Main navigation">
        {[...primary, ...(moreLink.href ? [moreLink] : []), collection].map(
          (item) => (
            <NavigationLink
              key={item.key}
              item={item}
              LinkComponent={LinkComponent}
            />
          ),
        )}
      </nav>
      <LinkComponent href="/trips/new" className="create">
        Your next adventure
        <br />
        Create a Trip
      </LinkComponent>
      <LinkComponent href="/profile" className="account">
        Account ›
      </LinkComponent>
    </aside>
  );
}
