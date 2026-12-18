// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { overviewTrip, overviewTask } from "./fixtures/trip-overview";
import { EssentialsView } from "../components/essentials/view";
import { PackingManager } from "../components/packing-manager";
import type { ManagedPackingItem } from "../lib/packing-documents";
const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("../lib/access", () => ({ access: mocks.access }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("keeps existing shared tasks and booking links under Prep without a separate reminders destination", async () => {
  const task = overviewTask({ booking_id: "saved-booking" });
  mocks.access.mockResolvedValue({
    db: {
      from: (table: string) => ({
        select: () => ({
          eq: async () => ({
            data: table === "prep_tasks" ? [task] : [],
            error: null,
          }),
        }),
      }),
    },
  });
  render(
    await EssentialsView({ trip: overviewTrip, segments: [], edit: task.id }),
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Prep");
  expect(
    screen.getByRole("heading", { name: "Shared trip checklist" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: task.title }).getAttribute("href"),
  ).toContain("view=bookings&edit=saved-booking");
  expect(
    screen.getByRole("link", { name: "Edit task" }).getAttribute("href"),
  ).toContain(`view=prep&group=shared&edit=${task.id}`);
  expect(screen.getByRole("heading", { name: "Edit task" })).toBeTruthy();
  expect(
    screen.getByRole("navigation", { name: "Preparation sections" })
      .textContent,
  ).toBe("Before you goPacking");
  expect(screen.queryByRole("link", { name: "Reminders" })).toBeNull();
});

it("opens an old packing item bookmark in its saved list and respects read-only access", () => {
  const item: ManagedPackingItem = {
    id: "55555555-5555-4555-8555-555555555555",
    trip_id: overviewTrip.id,
    list_id: "66666666-6666-4666-8666-666666666666",
    title: "Saved cable",
    category: "Electronics",
    quantity: 2,
    packed: false,
    notes: "Already saved",
    packing_revision: 3,
    position: 0,
  };
  const props = {
    trip: overviewTrip,
    items: [item],
    lists: [
      {
        id: "77777777-7777-4777-8777-777777777777",
        trip_id: overviewTrip.id,
        traveler: "First list",
        packing_revision: 0,
      },
      {
        id: item.list_id,
        trip_id: overviewTrip.id,
        traveler: "Saved list",
        packing_revision: 0,
      },
    ],
    initialEdit: item.id,
    canEdit: true,
    ready: true,
    copySources: [],
    templateSources: [],
    reminders: null,
    mutate: vi.fn(),
  };
  render(<PackingManager {...props} />);
  expect(
    (screen.getByLabelText("Packing list") as HTMLSelectElement).value,
  ).toBe(item.list_id);
  expect((screen.getByDisplayValue(item.title) as HTMLInputElement).value).toBe(
    item.title,
  );
  expect(screen.getByRole("button", { name: "Save item" })).toBeTruthy();
  cleanup();
  render(<PackingManager {...props} canEdit={false} />);
  expect(screen.queryByRole("button", { name: "Save item" })).toBeNull();
  expect(props.mutate).not.toHaveBeenCalled();
});
