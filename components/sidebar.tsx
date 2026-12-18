import type { ElementType } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import type { TripCard } from "../lib/trip-collection";
import type { NavigationLink as NavigationItem } from "../lib/app-navigation";
import { MobileNavigation } from "./mobile-navigation";
import { ActiveTripSwitcher } from "./active-trip-switcher";
import { NavigationLink } from "./navigation-link";

export function Sidebar({
  trips,
  activeTrip,
  unavailable,
  primary,
  utility,
  more,
  collection,
  onTripChange,
  LinkComponent = "a",
}: {
  trips: TripCard[];
  activeTrip: TripCard | null;
  unavailable: boolean;
  primary: NavigationItem[];
  utility: NavigationItem[];
  more: NavigationItem[];
  collection: NavigationItem;
  onTripChange?: (id: string) => void;
  LinkComponent?: ElementType;
}) {
  return (
    <aside className="app-sidebar" aria-label="Travel workspace">
      <LinkComponent
        className="app-logo"
        href={primary.find((item) => item.key === "hub")?.href || "/"}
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
      <nav className="app-sidebar-nav" aria-label="Main navigation">
        {primary.map((item) => (
          <NavigationLink
            key={item.key}
            item={item}
            LinkComponent={LinkComponent}
          />
        ))}
      </nav>
      {more.length > 0 && (
        <div className="app-desktop-more">
          <MobileNavigation
            desktop
            primary={[]}
            more={more}
            LinkComponent={LinkComponent}
          />
        </div>
      )}
      <nav aria-label="Trip collection">
        <NavigationLink item={collection} LinkComponent={LinkComponent} />
      </nav>
      <LinkComponent href="/trips/new" className="app-create-trip">
        <span className="app-create-icon">
          <Plus size={20} aria-hidden="true" />
        </span>
        <span className="app-create-eyebrow">Your next adventure</span>
        <strong>
          Create a Trip <ArrowUpRight size={17} aria-hidden="true" />
        </strong>
      </LinkComponent>
      <nav
        className="app-sidebar-utility"
        aria-label="Workspace settings and help"
      >
        {utility.map((item) => (
          <NavigationLink
            key={item.key}
            item={item}
            LinkComponent={LinkComponent}
          />
        ))}
      </nav>
      <p className="app-signature">Pfew. You’re on your way.</p>
    </aside>
  );
}
