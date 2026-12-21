// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  within,
} from "@testing-library/react";
import {
  ActiveOverview as ActiveOverviewView,
  type ActiveOverviewProps,
} from "../components/active-overview";
import { duringTripPlan } from "../lib/during-trip";
import {
  batch03Trip as trip,
  batch03State,
  batch03Now,
  batch03Ideas,
} from "./fixtures/batch03-data";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
// The server computes the plan for `now`; mirror that here.
function ActiveOverview(
  props: Omit<ActiveOverviewProps, "plan"> & {
    plan?: ActiveOverviewProps["plan"];
  },
) {
  return (
    <ActiveOverviewView
      {...props}
      plan={
        props.plan ||
        duringTripPlan(
          props.trip,
          props.segments,
          props.bookings,
          new Date(props.now),
        )
      }
    />
  );
}
function props(mode: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(batch03Now));
  return {
    trip,
    ...batch03State(mode),
    bookings: mode==="free"?(batch03State(mode).bookings?.filter(b=>b.category==="accommodation")||[]):batch03State(mode).bookings,
    savedIdeas: batch03State(mode).ideas,
    tasks: [],
    now: batch03Now,
    role: "owner" as const,
  };
}
it("keeps earlier and untimed activities visible, shows booking commitments and current stay, and never shows a countdown", () => {
  render(<ActiveOverview {...props("planned")} />);
  const today = screen.getByRole("list", { name: "Today’s saved plans" });
  expect(within(today).getByText("Walk along the river")).toBeTruthy();
  expect(within(today).getByText("Find a spot for lunch")).toBeTruthy();
  expect(within(today).getByText("Saved afternoon reservation")).toBeTruthy();
  expect(screen.getByText("Your stay")).toBeTruthy();
  expect(screen.queryByText(/days to go|overdue|next activity/i)).toBeNull();
  expect(
    screen.queryByRole("region", { name: "A little inspiration for today" }),
  ).toBeNull();
});
it("adds an idea once, refreshes source data and never invents a Today entry from a mutation ID", async () => {
  const input = props("free"),
    refresh = vi.fn();
  let resolve!: (value: { id: string }) => void;
  const mutate = vi.fn(
    () =>
      new Promise<{ id: string }>((r) => {
        resolve = r;
      }),
  );
  const view = render(
    <ActiveOverview {...input} mutate={mutate} onRefresh={refresh} />,
  );
  const button = screen.getByRole("button", {
    name: `Add ${batch03Ideas[0].title} to today`,
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mutate).toHaveBeenCalledOnce();
  expect(mutate).toHaveBeenCalledWith({
    op: "add-idea",
    id: batch03Ideas[0].id,
    day: "2027-05-03",
    destination: input.segments[0].id,
  });
  await act(async () => {
    resolve({ id: "new-saved-plan" });
  });
  expect(
    screen.queryByText(batch03Ideas[0].title),
  ).toBeNull();
  const persisted = {
    ...input.segments[0],
    id: "new-saved-plan",
    kind: "activity",
    status: "planned",
    title: "Authoritative saved title",
    start_date: "2027-05-03",
    end_date: "2027-05-03",
    local_time: "",
  };
  view.rerender(
    <ActiveOverview
      {...input}
      segments={[...input.segments, persisted]}
      mutate={mutate}
      onRefresh={refresh}
    />,
  );
  expect(
    within(screen.getByRole("list", { name: "Today’s saved plans" })).getByText(
      "Authoritative saved title",
    ),
  ).toBeTruthy();
  expect(refresh).toHaveBeenCalledOnce();
});
it("more inspiration reveals cached sources only, and viewers cannot schedule ideas", () => {
  const input = props("free");
  const mutate = vi.fn();
  const view = render(<ActiveOverview {...input} mutate={mutate} />);
  expect(screen.queryByText(batch03Ideas[2].title)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "More inspiration" }));
  expect(screen.getByText(batch03Ideas[2].title)).toBeTruthy();
  expect(mutate).not.toHaveBeenCalled();
  view.rerender(<ActiveOverview {...input} role="viewer" mutate={mutate} />);
  expect(screen.queryByRole("button", { name: /^Add .* to today/ })).toBeNull();
  expect(screen.queryByRole("link", { name: "Add a plan" })).toBeNull();
});
it("preserves source ideas on failed saves and shows an honest unavailable state", async () => {
  const input = props("free"),
    mutate = vi.fn(async () => ({ error: "Unavailable" }));
  const view = render(<ActiveOverview {...input} mutate={mutate} />);
  fireEvent.click(
    screen.getByRole("button", {
      name: `Add ${batch03Ideas[0].title} to today`,
    }),
  );
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(
    screen.getByRole("button", {
      name: `Add ${batch03Ideas[0].title} to today`,
    }),
  ).toBeTruthy();
  view.rerender(
    <ActiveOverview
      {...input}
      ideasAvailable={false}
      savedIdeas={[]}
      mutate={mutate}
    />,
  );
  expect(screen.getByText(/Suggestions couldn’t be loaded/)).toBeTruthy();
});
it("refreshes the server plan once when the trip-local day passes, without remounting an unrelated unsaved field", () => {
  const input = props("planned"),
    refresh = vi.fn();
  const view = render(
    <>
      <input aria-label="Unsaved note" defaultValue="Keep my edit" />
      <ActiveOverview {...input} onRefresh={refresh} />
    </>,
  );
  expect(refresh).not.toHaveBeenCalled();
  const field = screen.getByLabelText("Unsaved note");
  const later = new Date("2027-05-03T22:01:00Z");
  vi.setSystemTime(later);
  act(() => window.dispatchEvent(new Event("focus")));
  act(() => window.dispatchEvent(new Event("focus")));
  expect(refresh).toHaveBeenCalledOnce();
  view.rerender(
    <>
      <input aria-label="Unsaved note" defaultValue="Keep my edit" />
      <ActiveOverview
        {...input}
        now={later.toISOString()}
        onRefresh={refresh}
      />
    </>,
  );
  expect(screen.getByText(/May 4 · Day 4/)).toBeTruthy();
  expect(refresh).toHaveBeenCalledOnce();
  expect(screen.queryByText("Walk along the river")).toBeNull();
  expect(screen.getByLabelText("Unsaved note")).toBe(field);
  expect((field as HTMLInputElement).value).toBe("Keep my edit");
});
