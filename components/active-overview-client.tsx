"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { changeItinerary } from "../app/itinerary-actions";
import { ActiveOverview, type ActiveOverviewProps } from "./active-overview";
export function ActiveOverviewClient(props: ActiveOverviewProps) {
  const router = useRouter();
  return (
    <ActiveOverview
      key={props.trip.id}
      {...props}
      LinkComponent={Link}
      mutate={(command) => changeItinerary(props.trip.id, command)}
      onRefresh={() => router.refresh()}
    />
  );
}
