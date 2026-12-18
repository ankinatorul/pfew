"use client";
import {
  useRef,
  useCallback,
  useMemo,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTripClock } from "../lib/use-trip-clock";
import { lifecycle } from "../lib/domain";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { AccountProfile } from "../lib/account-profile";
import type { TripCard } from "../lib/trip-collection";
import {
  defaultActiveTrip,
  isWorkspacePath,
  resolveActiveTrip,
  routeTripId,
  tripSwitchHref,
} from "../lib/app-navigation";
import {
  readActiveTrip,
  forgetActiveTrip,
  rememberActiveTrip,
  subscribeActiveTrip,
} from "../lib/active-trip-store";
import { AccountMenu } from "./account-menu";
import { AppShellView } from "./app-shell-view";
import { PublicShell } from "./public-shell";

const serverSnapshot = () => null;
export function AppShell({
  children,
  userId,
  profile,
  trips: allTrips,
  unavailable,
  fallbackId,
}: {
  children: ReactNode;
  userId: string;
  profile: AccountProfile;
  trips: TripCard[];
  unavailable: boolean;
  fallbackId: string | null;
}) {
  const trips = useMemo(
    () => allTrips.filter((trip) => trip.creation_state !== "draft"),
    [allTrips],
  );
  const pathname = usePathname(),
    query = useSearchParams(),
    router = useRouter();
  const snapshot = useCallback(() => readActiveTrip(userId), [userId]);
  const savedId = useSyncExternalStore(
    subscribeActiveTrip,
    snapshot,
    serverSnapshot,
  );
  const featuredId = query.get("trip"),
    view = query.get("view") || "hub",
    day = query.get("day");
  const clock = useTripClock();
  const currentFallback =
    clock === null
      ? fallbackId
      : defaultActiveTrip(trips, new Date(clock))?.id || null;
  const activeTrip = resolveActiveTrip(
    trips,
    pathname,
    featuredId,
    savedId,
    currentFallback,
  );
  const workspace = isWorkspacePath(pathname);
  useEffect(() => {
    // Reconcile only against a successful fresh list, after leaving a trip route.
    if (
      !workspace ||
      unavailable ||
      routeTripId(pathname) ||
      !savedId ||
      trips.some((trip) => trip.id === savedId)
    )
      return;
    if (activeTrip) rememberActiveTrip(userId, activeTrip.id);
    else forgetActiveTrip(userId);
  }, [workspace, unavailable, pathname, savedId, trips, activeTrip, userId]);
  useEffect(() => {
    if (!workspace) return;
    const explicitId =
      routeTripId(pathname) || (pathname === "/" ? featuredId : null);
    if (explicitId && trips.some((trip) => trip.id === explicitId))
      rememberActiveTrip(userId, explicitId);
  }, [workspace, pathname, featuredId, trips, userId]);
  const stage = activeTrip
    ? clock === null
      ? activeTrip.lifecycle
      : lifecycle(
          activeTrip.start_date,
          activeTrip.end_date,
          activeTrip.timezone,
          new Date(clock),
        )
    : null;
  const rootEntry = useRef<string | null>(null);
  const overviewStage = useRef<{ id: string; stage: string | null } | null>(
    null,
  );
  useEffect(() => {
    const previous = overviewStage.current;
    if (
      activeTrip &&
      previous?.id === activeTrip.id &&
      previous.stage !== stage &&
      routeTripId(pathname) &&
      view === "hub"
    )
      router.refresh();
    overviewStage.current = activeTrip ? { id: activeTrip.id, stage } : null;
  }, [activeTrip, stage, pathname, view, router]);
  useEffect(() => {
    if (pathname !== "/") {
      rootEntry.current = null;
      return;
    }
    const entry = activeTrip?.id + ":" + (featuredId || "");
    if (rootEntry.current === entry) return;
    rootEntry.current = entry;
    if (
      pathname === "/" &&
      activeTrip &&
      ["upcoming", "traveling"].includes(stage || "")
    )
      router.replace(`/trips/${activeTrip.id}?view=hub`, { scroll: false });
    else if (activeTrip && !featuredId && savedId && savedId !== fallbackId)
      router.replace("/?trip=" + encodeURIComponent(activeTrip.id), {
        scroll: false,
      });
  }, [pathname, activeTrip, featuredId, savedId, fallbackId, stage, router]);
  if (!workspace)
    return <PublicShell profile={profile}>{children}</PublicShell>;
  return (
    <AppShellView
      now={clock === null ? undefined : new Date(clock)}
      trips={trips}
      activeTrip={activeTrip}
      unavailable={unavailable}
      pathname={pathname}
      view={view}
      day={day}
      LinkComponent={Link}
      accountMenu={<AccountMenu profile={profile} />}
      onTripChange={(id) => {
        const trip = trips.find((candidate) => candidate.id === id);
        if (!trip) return;
        rememberActiveTrip(userId, trip.id);
        router.push(tripSwitchHref(trip, pathname, view, day));
      }}
    >
      {pathname === "/" &&
      activeTrip &&
      ["upcoming", "traveling"].includes(stage || "") ? (
        <p role="status">Opening your trip…</p>
      ) : (
        children
      )}
    </AppShellView>
  );
}
