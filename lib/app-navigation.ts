import { lifecycle } from "./domain";
import type { TripCard } from "./trip-collection";
import { tripSectionUrl } from "./trip-navigation";

export type NavigationIcon =
  | "home"
  | "trips"
  | "itinerary"
  | "bookings"
  | "settings"
  | "help"
  | "hub"
  | "prep"
  | "map"
  | "share"
  | "edit"
  | "create"
  | "account"
  | "more";
export type NavigationLink = {
  key: string;
  label: string;
  icon: NavigationIcon;
  href: string | null;
  active: boolean;
};

export function isWorkspacePath(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/help" ||
    /^\/profile(?:\/checks)?\/?$/.test(pathname) ||
    /^\/trips(?:\/[^/]+)?\/?$/.test(pathname)
  );
}

export function routeTripId(pathname: string) {
  const id = /^\/trips\/([^/]+)\/?$/.exec(pathname)?.[1];
  return id && id !== "new" ? id : null;
}

export function defaultActiveTrip(trips: TripCard[], now = new Date()) {
  const ordered = trips
    .filter((t) => t.creation_state !== "draft")
    .sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  return (
    ordered.find(
      (t) =>
        lifecycle(t.start_date, t.end_date, t.timezone, now) === "traveling",
    ) ||
    ordered.find(
      (t) =>
        lifecycle(t.start_date, t.end_date, t.timezone, now) === "upcoming",
    ) ||
    ordered.at(-1) ||
    null
  );
}

export function resolveActiveTrip(
  trips: TripCard[],
  pathname: string,
  featuredId: string | null,
  savedId: string | null,
  fallbackId: string | null,
) {
  trips = trips.filter((t) => t.creation_state !== "draft");
  const routeId = routeTripId(pathname);
  // An inaccessible deep link must never acquire another trip's context.
  if (routeId) return trips.find((t) => t.id === routeId) || null;
  if (pathname === "/" && featuredId)
    return (
      trips.find((t) => t.id === featuredId) ||
      trips.find((t) => t.id === fallbackId) ||
      null
    );
  return (
    trips.find((t) => pathname === "/" && t.id === featuredId) ||
    trips.find((t) => t.id === savedId) ||
    trips.find((t) => t.id === fallbackId) ||
    null
  );
}

export function navigationDay(trip: TripCard, day: string | null) {
  return day &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= trip.start_date &&
    day <= trip.end_date
    ? day
    : trip.start_date;
}

export function tripSwitchHref(
  trip: TripCard,
  _pathname?: string,
  _view?: string,
  _day?: string | null,
) {
  // Retain the old call signature for consumers; switches intentionally discard section/day.
  void [_pathname, _view, _day];
  return tripSectionUrl(trip.id, "hub");
}

export function appNavigation(
  trip: TripCard | null,
  pathname: string,
  view: string,
  day: string | null,
  now?: Date,
) {
  const inTrip = Boolean(routeTripId(pathname));
  const sectionLink = (key: string) =>
    trip ? tripSectionUrl(trip.id, key, navigationDay(trip, day)) : null;
  const stage = trip
    ? now
      ? lifecycle(trip.start_date, trip.end_date, trip.timezone, now)
      : trip.lifecycle
    : null;
  const tripKeys = [
    "hub",
    "itinerary",
    "bookings",
    stage === "upcoming" || stage === "unknown" ? "prep" : "map",
  ];
  const labels: Record<string, string> = {
    hub: "Overview",
    itinerary: "Itinerary",
    bookings: "Bookings",
    prep: "Prep",
    map: "Map",
  };
  const primary: NavigationLink[] = trip
    ? tripKeys.map((key) => ({
        key,
        label: labels[key],
        icon: key as NavigationIcon,
        href: sectionLink(key),
        active:
          inTrip && (view === key || (key === "prep" && view === "packing")),
      }))
    : [];
  const collection: NavigationLink = {
    key: "trips",
    label: "My Trips",
    icon: "trips",
    href: "/trips",
    active: pathname === "/trips",
  };
  const utility: NavigationLink[] = [
    {
      key: "settings",
      label: "Settings",
      icon: "settings",
      href: "/profile",
      active: pathname.startsWith("/profile"),
    },
    {
      key: "help",
      label: "Help & Support",
      icon: "help",
      href: "/help",
      active: pathname === "/help",
    },
  ];
  const fourth = stage === "upcoming" || stage === "unknown" ? "map" : "prep";
  const more: NavigationLink[] = trip
    ? [
        {
          key: fourth,
          label: fourth === "map" ? "Map" : "Prep & packing",
          icon: fourth as NavigationIcon,
          href: sectionLink(fourth),
          active:
            inTrip &&
            (view === fourth || (fourth === "prep" && view === "packing")),
        },
        {
          key: "share",
          label: "Share trip",
          icon: "share",
          href: `/trips/${trip.id}?view=more&panel=share`,
          active: false,
        },
        {
          key: "edit",
          label: "Edit trip",
          icon: "edit",
          href:
            !trip.shared || trip.role === "editor"
              ? `/trips/${trip.id}?view=more&panel=edit`
              : null,
          active: inTrip && view === "settings",
        },
        {
          key: "trips",
          label: "My Trips",
          icon: "trips",
          href: "/trips",
          active: pathname === "/trips",
        },
        {
          key: "create",
          label: "Create a trip",
          icon: "create",
          href: "/trips/new",
          active: pathname === "/trips/new",
        },
        {
          key: "account",
          label: "Account",
          icon: "account",
          href: "/profile",
          active: pathname.startsWith("/profile"),
        },
      ]
    : [];
  const moreLink: NavigationLink = {
    key: "more",
    label: "More",
    icon: "more",
    href: trip ? sectionLink("more") : null,
    active: inTrip && (view === "more" || more.some((link) => link.active)),
  };
  return { primary, utility, more, moreLink, collection };
}
