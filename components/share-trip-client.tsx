"use client";
import { useRouter } from "next/navigation";
import { createInvitation, manageSharing } from "../app/collaboration-actions";
import type { SharingData } from "../lib/collaboration";
import { ShareTripPanel } from "./share-trip-panel";
export function ShareTripClient({
  data,
  defaultOpen,
  overviewActions,
  canEdit,
}: {
  data: SharingData;
  defaultOpen?: boolean;
  overviewActions?: boolean;
  canEdit?: boolean;
}) {
  const router = useRouter();
  return (
    <ShareTripPanel
      data={data}
      defaultOpen={defaultOpen}
      overviewActions={overviewActions}
      canEdit={canEdit}
      invite={(form) => createInvitation({}, form)}
      manage={manageSharing}
      onRefresh={() => router.refresh()}
      onClose={
        defaultOpen
          ? () => {
              const q = new URLSearchParams(window.location.search);
              q.delete("panel");
              router.replace(window.location.pathname + "?" + q, {
                scroll: false,
              });
            }
          : undefined
      }
    />
  );
}
