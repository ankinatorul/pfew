"use client";
import { useRouter } from "next/navigation";
import { manageSharing } from "../app/collaboration-actions";
import type { TripFile } from "../lib/packing-documents";
import { FilePrivacyControl } from "./file-privacy-control";
export function BookingFilePrivacy(props: {
  file: TripFile;
  tripId: string;
  userId: string;
  canEdit: boolean;
  ready: boolean;
}) {
  const router = useRouter();
  return (
    <FilePrivacyControl
      {...props}
      request={manageSharing}
      onRefresh={() => router.refresh()}
    />
  );
}
