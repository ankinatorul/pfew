// Isolated read transport. Never calls a real database or provider.
import { overviewTask, overviewTrip, overviewSegment } from "./trip-overview";
export {
  default,
  usePathname,
  useSearchParams,
  useRouter,
} from "./batch01-navigation";
export function unstable_rethrow() {}
export function redirect(url: string): never {
  throw new Error("Unexpected fixture redirect: " + url);
}
export function notFound(): never {
  throw new Error("Unexpected fixture not-found");
}
export async function access() {
  return {
    user: {
      id: "owner",
      email: "traveler@example.test",
      user_metadata: { name: "Fixture traveler" },
    },
    db: {
      async rpc(name: string) {
        return {
          error: null,
          data:
            name === "trip_people"
              ? [
                  {
                    user_id: "owner",
                    membership_id: null,
                    role: "owner",
                    name: "Fixture traveler",
                    email: null,
                    avatar_url: null,
                  },
                ]
              : name === "manage_trip_share_link"
                ? { enabled: false, revision: 0 }
                : 1,
        };
      },
      from(table: string) {
        const data =
          table === "prep_tasks"
            ? [overviewTask()]
            : table === "trips"
              ? [overviewTrip]
              : table === "trip_segments"
                ? [
                    overviewSegment(),
                    overviewSegment({
                      id: "88888888-8888-4888-8888-888888888888",
                      kind: "transport",
                      title: "Saved train journey",
                      transport_mode: "train",
                      origin: "Saved departure",
                      arrival_location: "Saved arrival",
                      local_time: "10:00",
                    }),
                    overviewSegment({
                      id: "99999999-9999-4999-8999-999999999999",
                      kind: "stay",
                      title: "Saved stay plan",
                    }),
                  ]
                : [];
        const q = {
          select: () => q,
          eq: () => q,
          is: () => q,
          in: () => q,
          not: () => q,
          order: () => q,
          limit: () => q,
          maybeSingle: async () => ({
            data: table === "trips" ? overviewTrip : null,
            error: null,
          }),
          then: (resolve: (v: unknown) => unknown) =>
            Promise.resolve({ data, error: null }).then(resolve),
        };
        return q;
      },
    },
  };
}
