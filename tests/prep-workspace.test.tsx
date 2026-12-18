// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  within,
  waitFor,
  cleanup,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
vi.mock("../app/personal-prep-actions", () => ({
  changePersonalPrep: vi.fn(),
}));
import { PrepWorkspace } from "../components/prep-workspace";
import {
  applyPersonalPrep,
  emptyPersonalPrep,
  type PrepSnapshot,
  type PersonalPrepCommand,
} from "../lib/personal-prep";
import { smartPrep } from "../lib/smart-prep";
import { overviewTrip as trip } from "./fixtures/trip-overview";
afterEach(cleanup);
function fixture() {
  let saved: PrepSnapshot = { revision: -1, state: emptyPersonalPrep() };
  const mutate = vi.fn(
    async (_revision: number, command: PersonalPrepCommand) => {
      saved = {
        revision: saved.revision + 1,
        state: applyPersonalPrep(saved.state, command, trip),
      };
      return { snapshot: saved };
    },
  );
  const props = () => ({
    trip,
    snapshot: saved,
    ready: true,
    suggestions: smartPrep(trip, [], [], []),
    today: "2027-04-25",
    mutate,
  });
  return { props, mutate, get: () => saved };
}
it("keeps suggestion decisions after remount and restores them explicitly", async () => {
  const f = fixture(),
    user = userEvent.setup();
  const mounted = render(<PrepWorkspace {...f.props()} tab="before" />);
  await user.click(screen.getByRole("button", { name: "Not relevant" }));
  await waitFor(() => expect(f.get().state.decisions).toHaveLength(1));
  mounted.unmount();
  render(<PrepWorkspace {...f.props()} tab="before" />);
  expect(screen.queryByRole("button", { name: "Not relevant" })).toBeNull();
  await user.click(screen.getByText("Sorted & dismissed · 1"));
  await user.click(
    screen.getByRole("button", { name: /Restore Check your stay plans/ }),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Not relevant" })).toBeTruthy(),
  );
});
it("supports private reminders with optional dates, edit, complete and delete", async () => {
  const f = fixture(),
    user = userEvent.setup();
  render(<PrepWorkspace {...f.props()} tab="before" />);
  await user.type(
    screen.getByLabelText("Reminder", { exact: true }),
    "Call the sitter",
  );
  await user.click(screen.getByRole("button", { name: "Add reminder" }));
  await waitFor(() => expect(f.get().state.reminders).toHaveLength(1));
  expect(f.get().state.reminders[0].due).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Edit Call the sitter" }),
  );
  fireEvent.change(screen.getByLabelText("Due date (optional)"), {
    target: { value: "2027-04-24" },
  });
  await user.click(screen.getByRole("button", { name: "Save reminder" }));
  expect(await screen.findByText("Overdue · 2027-04-24")).toBeTruthy();
  await user.click(screen.getByRole("checkbox", { name: /Call the sitter/ }));
  await waitFor(() => expect(f.get().state.reminders[0].done).toBe(true));
  await user.click(
    screen.getByRole("button", { name: "Delete Call the sitter" }),
  );
  await waitFor(() => expect(f.get().state.reminders).toHaveLength(0));
});
it("seeds packing once, persists deletion after remount, and edits/moves items into custom categories", async () => {
  const f = fixture(),
    user = userEvent.setup();
  const mounted = render(<PrepWorkspace {...f.props()} tab="packing" />);
  const shirt = await screen.findByRole("group", {
    name: "Shirts",
  });
  await user.click(within(shirt).getByRole("checkbox"));
  await waitFor(() =>
    expect(f.get().state.items.find((i) => i.title === "Shirts")?.packed).toBe(
      true,
    ),
  );
  await user.click(within(shirt).getByLabelText("Actions for Shirts"));
  await user.click(
    within(shirt).getByRole("button", { name: "Delete Shirts" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("group", { name: "Shirts" })).toBeNull(),
  );
  await user.type(screen.getByLabelText("Custom category"), "Camera gear");
  await user.click(screen.getByRole("button", { name: "Add category" }));
  await waitFor(() =>
    expect(f.get().state.categories).toContain("Camera gear"),
  );
  const form = screen.getByRole("form", { name: "Add packing item" });
  await user.type(within(form).getByLabelText("Item name"), "Camera");
  await user.selectOptions(
    within(form).getByLabelText("Category"),
    "Camera gear",
  );
  await user.click(within(form).getByRole("button", { name: "Add item" }));
  const camera = await screen.findByRole("group", { name: "Camera" });
  await user.click(within(camera).getByLabelText("Actions for Camera"));
  await user.click(
    within(camera).getByRole("button", { name: "Edit or move Camera" }),
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Category" }),
    "Electronics",
  );
  await user.click(screen.getByRole("button", { name: "Save item" }));
  await waitFor(() =>
    expect(
      f.get().state.items.find((i) => i.title === "Camera")?.category,
    ).toBe("Electronics"),
  );
  mounted.unmount();
  render(<PrepWorkspace {...f.props()} tab="packing" />);
  expect(screen.queryByRole("group", { name: "Shirts" })).toBeNull();
  expect(
    f.mutate.mock.calls.filter((call) => call[1].op === "initialize"),
  ).toHaveLength(1);
});
it("retains form input on failure and disables saves when private storage is unavailable", async () => {
  const user = userEvent.setup(),
    f = fixture();
  const mutate = vi.fn(async () => ({
    error: "Personal prep changed. Reload before saving.",
  }));
  const mounted = render(
    <PrepWorkspace {...f.props()} tab="before" mutate={mutate} />,
  );
  await user.type(
    screen.getByLabelText("Reminder", { exact: true }),
    "Keep my input",
  );
  await user.click(screen.getByRole("button", { name: "Add reminder" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(
    (screen.getByLabelText("Reminder", { exact: true }) as HTMLInputElement)
      .value,
  ).toBe("Keep my input");
  mounted.rerender(
    <PrepWorkspace {...f.props()} tab="before" ready={false} mutate={mutate} />,
  );
  expect(
    (screen.getByRole("button", { name: "Add reminder" }) as HTMLButtonElement)
      .disabled ||
      screen.getByRole("button", { name: "Add reminder" }).closest("fieldset")
        ?.disabled,
  ).toBe(true);
});
