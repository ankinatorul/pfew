import { schemaCapability } from "../../../lib/schema-capability";
export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { BookingCollectionClient } from "../../../components/booking-collection-client";
import { CreateTrip } from "../../../components/create-trip";
import { access } from "../../../lib/access";
import { loadBookingCollection } from "../../../lib/booking-collection-server";
import type { Trip } from "../../../lib/domain";
import { displayTrip } from "../../../lib/finalized-trips";
import {
  draftBasics,
  missingDraftSchema,
  privateDraftSchema,
  tripBasicsSchema,
} from "../../../lib/trip-drafts";

export default async function New({
  searchParams,
}: {
  searchParams: Promise<{
    draft?: string;
    new?: string;
    step?: string;
    legacy?: string;
    screen?: string;
  }>;
}) {
  const { db, user } = await access();
  const query = await searchParams;
  if (query.legacy === "1") redirect("/trips/new");
  if (
    (query.draft && !z.uuid().safeParse(query.draft).success) ||
    (query.new && !z.uuid().safeParse(query.new).success)
  )
    notFound();
  const { data, error } = await db
    .from("trips")
    .select("*")
    .eq("creation_state", "draft")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false });
  if (error && !missingDraftSchema(error))
    return (
      <div className="create-trip">
        <h1>Your drafts couldn’t be loaded.</h1>
        <p>
          Check your connection and refresh. Your saved drafts have not been
          changed.
        </p>
        <Link className="button secondary" href="/trips/new">
          Try again
        </Link>
      </div>
    );
  const parsed = privateDraftSchema.array().safeParse(data || []);
  if (!parsed.success)
    return (
      <div className="create-trip">
        <h1>Your drafts need a second look.</h1>
        <p>
          The saved draft format could not be read safely. Ask your developer to
          check it; nothing has been overwritten.
        </p>
      </div>
    );
  const drafts = parsed.data;
  const draft = query.draft
    ? drafts.find((item) => item.id === query.draft)
    : undefined;
  if (query.draft && !draft) {
    // Recover a lost success response or refresh without showing an editable draft.
    const { data: completed } = await db
      .from("trips")
      .select("*")
      .eq("id", query.draft)
      .eq("owner_id", user.id)
      .eq("creation_state", "finalized")
      .maybeSingle();
    const basics = tripBasicsSchema.safeParse({
      ...completed,
      destinations: completed?.draft_data?.destinations,
    });
    if (!completed?.draft_data?.finalization_receipt || !basics.success)
      notFound();
    redirect(`/trips/${completed.id}?view=hub`);
  }

  const id = draft?.id || query.new || randomUUID();
  if (
    draft &&
    query.step !== "1" &&
    tripBasicsSchema.safeParse(draftBasics(draft)).success
  ) {
    const collection = await loadBookingCollection(db, id);
    const tripRow = (data || []).find((row) => row.id === id) as Trip;
    const trip = displayTrip(tripRow);
    const finalization = await db.from("trips").select("theme").limit(0);
    return (
      <div className="create-trip">
        <BookingCollectionClient
          key={id}
          trip={trip}
          ownerUserId={user.id}
          finalizationReady={!finalization.error}
          initialEntries={collection.entries}
          initialAttachments={collection.attachments}
          ready={collection.ready}
          paymentDueReady={
            (await schemaCapability(db, "booking_payment_options_version")).data === 1
          }
          setupError={collection.error || (finalization.error?"Trip creation is temporarily unavailable. Your draft stays saved.":"")}
          live={
            process.env.AI_MODE === "live" && Boolean(process.env.AI_API_KEY)
          }
        />
      </div>
    );
  }

  return (
    <div className="create-trip">
      <CreateTrip
        userId={user.id}
        initialScreen={query.screen === "destinations" ? 2 : 1}
        id={id}
        draft={draft}
        drafts={drafts}
        ready={!error}
        explicit={Boolean(query.new || draft)}
      />
    </div>
  );
}
