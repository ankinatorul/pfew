// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { TripCrew } from "../components/trip-crew";
import type { TripPerson } from "../lib/collaboration";

afterEach(cleanup);

const person = (
  userId: string,
  name: string,
  role: TripPerson["role"],
): TripPerson => ({
  userId,
  name,
  role,
  membershipId: role === "owner" ? null : `m-${userId}`,
  email: null,
  avatarUrl: null,
  initials: name.slice(0, 2).toUpperCase(),
});

const people = [
  person("u3", "Zoe", "viewer"),
  person("u1", "Ana", "owner"),
  person("u2", "Bob", "editor"),
];

it("lists you first, then the owner, with role labels", () => {
  render(<TripCrew tripId="t1" people={people} userId="u2" role="editor" />);
  const items = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "BOYouCan edit",
    "ANAnaOwner",
    "ZOZoeCan view",
  ]);
  expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
});

it("gives the owner a link to manage sharing", () => {
  render(<TripCrew tripId="t1" people={people} userId="u1" role="owner" />);
  expect(
    screen.getByRole("link", { name: "Manage" }).getAttribute("href"),
  ).toBe("/trips/t1?view=hub&panel=share");
});

it("invites from a solo trip and hides when unavailable", () => {
  const { rerender, container } = render(
    <TripCrew
      tripId="t1"
      people={[person("u1", "Ana", "owner")]}
      userId="u1"
      role="owner"
    />,
  );
  expect(screen.getByText("Just you so far.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Invite" })).toBeTruthy();
  rerender(<TripCrew tripId="t1" people={null} userId="u1" role="owner" />);
  expect(container.innerHTML).toBe("");
});
