import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test, expect, type Page } from "@playwright/test";
import { AppShellView } from "../../components/app-shell-view";
import { ActiveOverview } from "../../components/active-overview";
import { TripOverviewView } from "../../components/trip-overview-view";
import { tripOverview } from "../../lib/trip-overview";
import {
  duringTrip as trip,
  duringNow as now,
  duringSegments,
  duringBooking,
  duringData,
} from "../fixtures/during-trip";

async function renderDashboard(
  page: Page,
  state:
    | "saved"
    | "bookings"
    | "empty"
    | "viewer"
    | "unknown"
    | "unavailable" = "saved",
) {
  await page.goto("/login");
  const styles = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  const current = state === "unknown" ? { ...trip, end_date: "" } : trip;
  const segments = state === "saved" ? duringSegments : [];
  const data = duringData();
  if (["empty", "viewer", "unknown"].includes(state)) data.bookings = [];
  if (state === "unavailable") data.bookings = null;
  const model = tripOverview(current, segments, data, now);
  const card = {
    ...current,
    shared: state === "viewer",
    lifecycle: "traveling" as const,
  };
  const markup = renderToStaticMarkup(
    <AppShellView
      trips={[card]}
      activeTrip={card}
      pathname={"/trips/" + trip.id}
      view="hub"
      day={model.dates.day || null}
      accountMenu={
        <div className="header-account">
          <button className="account-trigger" aria-label="Account menu">
            FT
          </button>
        </div>
      }
    >
      {model.during ? (
        <ActiveOverview
          trip={current}
          segments={segments}
          bookings={data.bookings}
          tasks={[]}
          now={now.toISOString()}
          initialPlan={model.during}
          role={state === "viewer" ? "viewer" : "owner"}
          mutate={
            state === "viewer"
              ? undefined
              : async () => ({ error: "Read-only layout fixture" })
          }
        />
      ) : (
        <TripOverviewView
          model={model}
          role={state === "viewer" ? "viewer" : "owner"}
        />
      )}
    </AppShellView>,
  );
  await page.setContent(
    '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
      styles.map((url) => `<link rel="stylesheet" href="${url}">`).join("") +
      "</head><body>" +
      markup +
      "</body></html>",
  );
  await expect(page.locator(".trip-overview h1")).toHaveCSS(
    "font-weight",
    "800",
  );
  await page.evaluate(() => document.fonts.ready);
}

test("the full Today list leads the active Overview with compact context and no duplicate summaries", async ({
  page,
}) => {
  await renderDashboard(page);
  const today = page.getByRole("region", { name: "Today’s plan" });
  await expect(today).toBeVisible();
  await expect(page.getByText(/Monday, May 3, 2027.*Day 3/)).toBeVisible();
  await expect(
    today.getByText("Planned activity", { exact: true }),
  ).toBeVisible();
  await expect(
    today.getByText("Booking · status unknown", { exact: true }),
  ).toBeVisible();
  await expect(
    today.getByRole("link", { name: "My saved afternoon booking" }),
  ).toHaveAttribute(
    "href",
    `/trips/${trip.id}?view=bookings&day=2027-05-03&edit=${duringBooking().id}`,
  );
  await expect(
    today.getByRole("link", { name: "View full itinerary" }),
  ).toHaveAttribute("href", `/trips/${trip.id}?view=itinerary&day=2027-05-03`);
  await expect(
    page.locator(
      ".overview-modules,.overview-glance,.overview-tabs,.overview-countdown",
    ),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "A little inspiration for today" }),
  ).toHaveCount(0);
});
test("the active dashboard fits phone, tablet, desktop and wide widths", async ({
  page,
}) => {
  await renderDashboard(page);
  for (const width of [320, 375, 768, 1024, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>(".app-main")!,
        root = document.querySelector<HTMLElement>(".trip-overview")!,
        style = getComputedStyle(main);
      return {
        fits: document.documentElement.scrollWidth <= innerWidth,
        width: root.getBoundingClientRect().width,
        available:
          main.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight),
      };
    });
    expect(layout.fits).toBe(true);
    expect(Math.abs(layout.width - layout.available)).toBeLessThan(1);
  }
});
test("booking-only, empty, unavailable and incomplete dates stay honest, and viewers cannot edit", async ({
  page,
}) => {
  await renderDashboard(page, "bookings");
  await expect(
    page.getByRole("region", { name: "Today’s plan" }).getByRole("listitem"),
  ).toHaveCount(1);
  await expect(
    page.getByRole("region", { name: "A little inspiration for today" }),
  ).toBeVisible();
  await renderDashboard(page, "empty");
  await expect(
    page.getByText("Nothing planned for today. Your day is yours.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Add a plan", exact: true }),
  ).toHaveAttribute(
    "href",
    `/trips/${trip.id}?view=add&kind=activity&day=2027-05-03`,
  );
  await renderDashboard(page, "unavailable");
  await expect(
    page.getByText("Nothing planned for today. Your day is yours.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/Bookings could not be loaded/)).toBeVisible();
  await renderDashboard(page, "unknown");
  await expect(
    page.getByRole("heading", { name: "Review your travel dates" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Today’s plan" })).toHaveCount(
    0,
  );
  await renderDashboard(page, "viewer");
  await expect(
    page.getByRole("link", { name: "Edit trip", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Add a plan", exact: true }),
  ).toHaveCount(0);
});
