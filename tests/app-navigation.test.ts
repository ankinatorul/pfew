import { describe, it, expect } from "vitest";
import {
  appNavigation,
  defaultActiveTrip,
  isWorkspacePath,
  resolveActiveTrip,
  tripSwitchHref,
} from "../lib/app-navigation";
import type { TripCard } from "../lib/trip-collection";

const trip: TripCard = {
  id: "owned",
  name: "Spring escape",
  start_date: "2027-05-01",
  end_date: "2027-05-10",
  timezone: "UTC",
  travelers: 2,
  style: "Comfort",
  shared: false,
  lifecycle: "upcoming",
};
const shared: TripCard = {
  ...trip,
  id: "shared",
  name: "Shared trip",
  shared: true,
};

describe("authorized trip context", () => {
  it("prioritizes a deep link, then an explicit Home selection, over a saved preference", () => {
    expect(
      resolveActiveTrip(
        [trip, shared],
        "/trips/owned",
        null,
        "shared",
        "shared",
      ),
    ).toBe(trip);
    expect(
      resolveActiveTrip([trip, shared], "/", "shared", "owned", "owned"),
    ).toBe(shared);
    expect(
      resolveActiveTrip([trip, shared], "/trips", null, "shared", "owned"),
    ).toBe(shared);
  });
  it("does not substitute another trip on an inaccessible deep link", () => {
    expect(
      resolveActiveTrip([trip], "/trips/inaccessible", null, "owned", "owned"),
    ).toBeNull();
  });
  it("ignores stale or foreign saved identifiers and handles an empty account", () => {
    expect(resolveActiveTrip([trip], "/trips", null, "revoked", "owned")).toBe(
      trip,
    );
    expect(resolveActiveTrip([], "/", "unknown", "unknown", null)).toBeNull();
  });
  it("chooses current, then upcoming, then recent past trips using trip-local dates", () => {
    const current = {
      ...trip,
      id: "current",
      timezone: "Pacific/Kiritimati",
      start_date: "2027-05-02",
      end_date: "2027-05-02",
    };
    const future = {
      ...trip,
      id: "future",
      start_date: "2027-06-01",
      end_date: "2027-06-10",
    };
    const now = new Date("2027-05-01T12:30:00Z");
    const past = { ...trip, start_date: "2027-04-01", end_date: "2027-04-10" };
    expect(defaultActiveTrip([future, current, past], now)).toBe(current);
    expect(defaultActiveTrip([future], now)).toBe(future);
    expect(defaultActiveTrip([trip, future], new Date("2027-07-01"))).toBe(
      future,
    );
  });
});
describe("trip switching",()=>{it("switches to the selected Overview without record context",()=>{for(const path of ["/","/profile","/trips/owned"])for(const view of ["bookings","settings","add","unknown"])expect(tripSwitchHref(shared,path,view,"2027-05-03")).toBe("/trips/shared?view=hub");});});
describe("shared route registry",()=>{
 it("keeps exactly five contextual entries across every lifecycle",()=>{for(const stage of ["upcoming","traveling","past","unknown"] as const)for(const view of ["hub","itinerary","bookings","prep","packing","map","more"]){const nav=appNavigation({...trip,lifecycle:stage},"/trips/owned",view,"2027-05-03");const links=[...nav.primary,nav.moreLink];expect(links.filter(l=>l.active)).toHaveLength(1);const before=stage==="upcoming"||stage==="unknown";const section=view==="packing"?"prep":view;expect(links.find(l=>l.active)?.key).toBe(section==="prep"&&!before||section==="map"&&before?"more":section);expect(new Set(links.map(l=>l.key)).size).toBe(5);expect(nav.more).toHaveLength(6);}});
  it("keeps public authentication, invitation, setup, and error screens outside the workspace", () => {
    for (const path of [
      "/login",
      "/auth/callback",
      "/setup",
      "/error",
      "/invites/token",
      "/unknown",
    ])
      expect(isWorkspacePath(path)).toBe(false);
    for (const path of [
      "/",
      "/trips",
      "/trips/new",
      "/trips/owned",
      "/profile",
      "/profile/checks",
      "/help",
    ])
      expect(isWorkspacePath(path)).toBe(true);
  });
  it("disables trip links when no authorized context exists and preserves global destinations", () => {
    const nav = appNavigation(null, "/", "hub", null);
    expect(
      nav.primary
        .filter((link) =>
          ["itinerary", "bookings", "packing", "documents"].includes(link.key),
        )
        .every((link) => link.href === null),
    ).toBe(true);
    expect(nav.collection?.href).toBe("/trips");
    expect(nav.more.some((link) => link.label === "Trip settings")).toBe(false);
  });
  it("retains all secondary tools without putting Budget or Favorites in the desktop sidebar", () => {
    const nav = appNavigation(shared, "/trips/shared", "budget", "2027-05-04");
    expect(nav.primary.map((link) => link.label)).toEqual([
      "Overview",
      "Itinerary",
      "Bookings",
      "Prep",
    ]);
    expect(nav.more.map(l=>l.key)).toEqual(["map","share","edit","trips","create","account"]);
    expect(nav.more.find(l=>l.key==="map")?.href).toBe("/trips/shared?view=map&day=2027-05-04");
    expect(nav.more.find(l=>l.key==="edit")?.href).toBeNull();
    expect(nav.more.some((link) => link.label === "Trip settings")).toBe(false);
    expect(new Set(nav.more.map((link) => link.key)).size).toBe(
      nav.more.length,
    );
  });
});
