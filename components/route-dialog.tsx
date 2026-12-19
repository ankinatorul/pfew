"use client";
import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookingDrawer } from "./booking-drawer";
export function RouteDialog({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const router = useRouter(),
    path = usePathname(),
    params = useSearchParams();
  return (
    <BookingDrawer
      title={title}
      busy={false}
      returnFocus={null}
      initialFocus="input:not([type=hidden])"
      closeLabel={`Close ${title.toLowerCase()}`}
      onClose={() => {
        const q = new URLSearchParams(params.toString());
        q.delete("panel");
        q.delete("destination");
        router.replace(path + "?" + q, { scroll: false });
      }}
    >
      {children}
    </BookingDrawer>
  );
}
