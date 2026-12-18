"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { access } from "../lib/access";
import { displayTrip } from "../lib/finalized-trips";
import type { Trip } from "../lib/domain";
import {
  applyPersonalPrep,
  personalPrepCommand,
  type PersonalPrepCommand,
  type PrepResult,
} from "../lib/personal-prep";
import { loadPersonalPrep } from "../lib/personal-prep-server";

export async function changePersonalPrep(
  tripId: string,
  revision: number,
  command: PersonalPrepCommand,
): Promise<PrepResult> {
  const parsed = personalPrepCommand.safeParse(command);
  if (
    !z.uuid().safeParse(tripId).success ||
    !Number.isInteger(revision) ||
    revision < -1 ||
    !parsed.success
  )
    return { error: "Check the details and try again." };
  const { db, user } = await access();
  const trip = await db
    .from("trips")
    .select("*")
    .eq("id", tripId)
    .maybeSingle();
  if (trip.error || !trip.data || trip.data.creation_state === "draft")
    return { error: "Trip unavailable." };
  const current = await loadPersonalPrep(db, tripId, user.id);
  if (!current.ready)
    return { error: "Personal prep is unavailable. Reconnect and reload." };
  if (current.snapshot.revision !== revision)
    return { error: "Personal prep changed. Reload before saving." };
  try {
    const state = applyPersonalPrep(
      current.snapshot.state,
      parsed.data,
      displayTrip(trip.data as Trip),
    );
    const { data, error } = await db.rpc("save_personal_trip_prep", {
      target: tripId,
      expected: revision,
      next_state: state,
    });
    if (error)
      return {
        error: /changed/i.test(error.message)
          ? "Personal prep changed. Reload before saving."
          : "Couldn’t save personal prep. Your input is still here.",
      };
    revalidatePath(`/trips/${tripId}`);
    return { snapshot: data };
  } catch (error) {
    return {
      error:
        error instanceof z.ZodError
          ? "Check the details or list size."
          : error instanceof Error
            ? error.message
            : "Couldn’t save personal prep.",
    };
  }
}
