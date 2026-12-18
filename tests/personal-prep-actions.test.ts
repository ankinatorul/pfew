import { it, expect, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  load: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("../lib/access", () => ({ access: m.access }));
vi.mock("../lib/personal-prep-server", () => ({ loadPersonalPrep: m.load }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
import { changePersonalPrep } from "../app/personal-prep-actions";
import { emptyPersonalPrep } from "../lib/personal-prep";
import { overviewTrip as trip } from "./fixtures/trip-overview";
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    user: { id: "current-user" },
    db: {
      rpc: m.rpc,
      from: () => {
        const q = {
          select: () => q,
          eq: () => q,
          maybeSingle: async () => ({
            data: { ...trip, creation_state: "finalized" },
            error: null,
          }),
        };
        return q;
      },
    },
  });
  m.load.mockResolvedValue({
    ready: true,
    snapshot: { revision: -1, state: emptyPersonalPrep() },
  });
  m.rpc.mockResolvedValue({
    data: { revision: 0, state: { ...emptyPersonalPrep(), initialized: true } },
    error: null,
  });
});
it("uses the authenticated user and authorized trip, validates commands, and saves through the RLS invoker RPC", async () => {
  expect(
    (await changePersonalPrep(trip.id, -1, { op: "initialize" })).error,
  ).toBeUndefined();
  expect(m.load).toHaveBeenCalledWith(
    expect.anything(),
    trip.id,
    "current-user",
  );
  expect(m.rpc).toHaveBeenCalledWith("save_personal_trip_prep", {
    target: trip.id,
    expected: -1,
    next_state: expect.objectContaining({
      initialized: true,
      items: expect.any(Array),
    }),
  });
  expect(m.rpc.mock.calls[0][1].next_state.items).toHaveLength(7);
  expect(m.revalidate).toHaveBeenCalledWith(`/trips/${trip.id}`);
  m.access.mockClear();
  expect(
    (await changePersonalPrep("invalid", -1, { op: "initialize" })).error,
  ).toBeTruthy();
  expect(m.access).not.toHaveBeenCalled();
});
it("never writes an unavailable or stale private snapshot and returns a recoverable conflict", async () => {
  m.load.mockResolvedValueOnce({
    ready: false,
    snapshot: { revision: -1, state: emptyPersonalPrep() },
  });
  expect(
    (await changePersonalPrep(trip.id, -1, { op: "initialize" })).error,
  ).toContain("unavailable");
  m.load.mockResolvedValueOnce({
    ready: true,
    snapshot: { revision: 2, state: emptyPersonalPrep() },
  });
  expect(
    (await changePersonalPrep(trip.id, 1, { op: "initialize" })).error,
  ).toContain("Reload");
  expect(m.rpc).not.toHaveBeenCalled();
});
