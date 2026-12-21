// @vitest-environment jsdom
import { it, expect, vi, afterEach, beforeAll } from "vitest";
import { useRef, useState } from "react";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { PlanDrawer, type FlightSaver } from "../components/plan-drawer";
import type { ActivityInput } from "../lib/itinerary-input";
import type { Trip } from "../lib/domain";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const trip = {
  id: "11111111-1111-4111-8111-111111111111",
  start_date: "2026-12-26",
  end_date: "2027-01-15",
  timezone: "Asia/Bangkok",
  currency: "EUR",
} as Trip;

function Harness({
  flight,
  onClose = () => {},
}: {
  flight?: FlightSaver;
  onClose?: () => void;
}) {
  const [editor, setEditor] = useState<ActivityInput | null>({
    id: "22222222-2222-4222-8222-222222222222",
    revision: 0,
    title: "",
    day: "2026-12-28",
    start: "",
    end: "",
    location: "",
    notes: "",
    category: "",
    destination: "",
  });
  const titleRef = useRef<HTMLInputElement>(null),
    formRef = useRef<HTMLFormElement>(null);
  if (!editor) return <p>closed</p>;
  return (
    <PlanDrawer
      trip={trip}
      editor={editor}
      setEditor={setEditor}
      isNew
      destinations={[]}
      pending={false}
      error=""
      returnFocus={null}
      titleRef={titleRef}
      formRef={formRef}
      flight={flight}
      onSave={(e) => e.preventDefault()}
      onClose={() => {
        onClose();
        setEditor(null);
      }}
    />
  );
}

it("shows only the essentials, titled with the day", () => {
  render(<Harness />);
  expect(
    screen.getByRole("heading", { name: "Add to Mon 28 Dec" }),
  ).toBeTruthy();
  expect(screen.getByLabelText("What’s the plan?")).toBeTruthy();
  expect(screen.queryByLabelText("Where")).toBeNull();
  expect(screen.queryByRole("radiogroup")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Add place, note/ }));
  expect(screen.getByLabelText("Where")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Food & Drink" })).toBeTruthy();
});

it("closes without asking when nothing was typed", () => {
  const confirm = vi.spyOn(window, "confirm");
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: /close/i }));
  expect(confirm).not.toHaveBeenCalled();
  expect(screen.getByText("closed")).toBeTruthy();
});

it("switches to a flight in the same drawer and saves it as a flight booking", async () => {
  const save = vi.fn(async () => ({}));
  const closed = vi.fn();
  render(
    <Harness
      flight={{ timezone: "Asia/Bangkok", paymentDueReady: true, save }}
      onClose={closed}
    />,
  );
  fireEvent.click(screen.getByLabelText("✈ Flight"));
  expect(
    screen.getByRole("heading", { name: "Add to Mon 28 Dec" }),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Flight number"), {
    target: { value: "FD 3213" },
  });
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "DMK" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "KBV" } });
  fireEvent.change(screen.getByLabelText("Departs"), {
    target: { value: "13:50" },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add flight" }));
  });
  expect(save).toHaveBeenCalledTimes(1);
  const form = (save.mock.calls[0] as unknown as [FormData])[0];
  expect(Object.fromEntries(form)).toMatchObject({
    category: "flight",
    title: "FD 3213",
    origin: "DMK",
    destination: "KBV",
    start_date: "2026-12-28",
    end_date: "2026-12-28",
    local_time: "13:50",
    timezone: "Asia/Bangkok",
    currency: "EUR",
    trip_id: trip.id,
  });
  expect(closed).toHaveBeenCalled();
});

it("asks for a flight number before saving", async () => {
  const save = vi.fn(async () => ({}));
  render(
    <Harness
      flight={{ timezone: "Asia/Bangkok", paymentDueReady: true, save }}
    />,
  );
  fireEvent.click(screen.getByLabelText("✈ Flight"));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add flight" }));
  });
  expect(save).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toMatch(/flight number/);
});
