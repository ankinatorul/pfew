"use client";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { finalizeTripDraft } from "../app/trip-review-actions";
import { rememberActiveTrip } from "../lib/active-trip-store";
import { clearLocalBasics } from "../lib/trip-draft-cache";
import { bookingReviewStamp } from "../lib/trip-review";
import { travelStyleLabel } from "../lib/trip-style";
import { BookingCollection } from "./booking-collection";
export function BookingCollectionClient({
  ownerUserId,
  ...props
}: ComponentProps<typeof BookingCollection> & { ownerUserId?: string }) {
  const router = useRouter();
  return (
    <BookingCollection
      {...props}
      onRefresh={() => router.refresh()}
      onNavigate={(step) => {
        router.push(
          `/trips/new?draft=${props.trip.id}&step=${step}${step === 1 ? "&screen=destinations" : ""}`,
        );
        router.refresh();
      }}
      onFinish={
        props.stepMode === false
          ? undefined
          : async (entries) => {
              const result = await finalizeTripDraft({
                id: props.trip.id,
                revision: props.trip.draft_revision || 0,
                style: travelStyleLabel(props.trip.style),
                bookings: bookingReviewStamp(entries),
              });
              if ("error" in result) return result;
              if (!result.finalized)
                return {
                  error:
                    "Creation wasn’t confirmed. Reload your saved draft before retrying.",
                };
              if (ownerUserId) {
                clearLocalBasics(ownerUserId, result.id);
                rememberActiveTrip(ownerUserId, result.id);
              }
              router.push(`/trips/${result.id}?view=hub`);
              router.refresh();
            }
      }
    />
  );
}
