import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test, expect, type Page } from "@playwright/test";
import { HomeView } from "../../components/home-view";
import { AppShellView } from "../../components/app-shell-view";

// Synthetic records are confined to tests. Render the actual Home and sidebar;
// there is no fixture route, provider call, or database mutation in the app.
async function renderHome(page: Page) {
  await page.goto("/login");
  const styles = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  const markup = renderToStaticMarkup(
    <AppShellView
      trips={[]}
      activeTrip={null}
      pathname="/"
      view="hub"
      day={null}
      accountMenu={
        <div className="header-account">
          <button className="account-trigger" aria-label="Account menu">
            AT
          </button>
        </div>
      }
    >
      <HomeView firstName="Traveler" />
    </AppShellView>,
  );
  await page.setContent(
    '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
      styles
        .map((url) => '<link rel="stylesheet" href="' + url + '">')
        .join("") +
      "</head><body>" +
      markup +
      "</body></html>",
  );
  await expect(page.locator(".home-hq h1")).toHaveCSS("font-weight", "800");
  await page.evaluate(() => document.fonts.ready);
}

test("the first-time Welcome retains its design and creation action across widths", async ({
  page,
}, info) => {
  await renderHome(page);
  const home = page.locator(".home-hq");
  await expect(home.getByRole("heading", { level: 1 })).toHaveText(
    "Less oh no.More let’s go.",
  );
  await expect(
    home.getByRole("link", { name: "Create a trip" }),
  ).toHaveAttribute("href", "/trips/new");
  for (const width of [320, 375, 768, 1024, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      home.getByRole("link", { name: "Create a trip" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize(info.project.use.viewport!);
  await page.screenshot({
    path: `tests/screenshots/cleanup/${info.project.name}/welcome.png`,
    fullPage: true,
  });
});
test("an empty account has no fictional trips or retired Home summary", async ({
  page,
}) => {
  await renderHome(page);
  await expect(page.locator(".home-hq").getByRole("link")).toHaveCount(1);
  await expect(
    page.locator(".home-featured-trip,.home-summary-grid,.home-other-trips"),
  ).toHaveCount(0);
});
