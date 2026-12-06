import { test, expect, type Page } from "@playwright/test";
import { build } from "vite";
import { resolve, dirname } from "node:path";
import { batch01Trips } from "../fixtures/batch01-trips";
import { tripOverview } from "../../lib/trip-overview";
let bundle = "";
test.beforeAll(async () => {
  test.setTimeout(180000);
  const runtime = resolve("tests/fixtures/batch01-navigation.tsx");
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "isolated-shell-navigation",
        enforce: "pre",
        load(id) {
          if (id === "\0batch01-avatar")
            return "import{createElement}from'react';export default function Image(p){return createElement('img',p)}";
        },
        resolveId(source, importer) {
          if (source === "next/image") return "\0batch01-avatar";
          if (
            ["next/link", "next/navigation"].includes(source) ||
            (importer &&
              source.startsWith(".") &&
              resolve(dirname(importer), source).replace(/\.[jt]sx?$/, "") ===
                resolve("app/actions"))
          )
            return runtime;
        },
      },
    ],
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      __B01_MODELS__: JSON.stringify(
        Object.fromEntries(
          batch01Trips.map((t) => [
            t.id,
            tripOverview(
              t,
              [],
              {
                bookings: [],
                tasks: [],
                packingLists: [],
                packingItems: [],
                documents: [],
                allocations: [],
                expenses: [],
                includePrepaid: true,
                findings: [],
                decisions: [],
              },
              new Date("2026-12-04T12:00:00Z"),
            ),
          ]),
        ),
      ),
    },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve("tests/fixtures/batch01-shell-browser.tsx"),
        formats: ["iife"],
        name: "Batch01ShellFixture",
      },
    },
  });
  bundle = (Array.isArray(result) ? result : [result])
    .flatMap((r) => ("output" in r ? r.output : []))
    .filter((x) => x.type === "chunk")
    .map((x) => x.code)
    .join("\n");
});
async function mount(page: Page, route = "/trips/upcoming?view=hub") {
  page.on("pageerror", (error) => console.log("Shell fixture:", error.message));
  await page.goto("/login");
  const styles = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((ls) => ls.map((l) => (l as HTMLLinkElement).href));
  await page.clock.install({ time: new Date("2026-12-04T12:00:00Z") });
  await page.evaluate((route) => {
    localStorage.clear();
    history.replaceState({}, "", route);
  }, route);
  await page.setContent(
    '<html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
      styles.map((s) => `<link rel="stylesheet" href="${s}">`).join("") +
      '</head><body><div id="fixture-root"></div></body></html>',
  );
  await page.addScriptTag({ content: bundle });
}
function nav(page: Page) {
  return page.viewportSize()!.width < 1024
    ? page.getByRole("navigation", { name: "Mobile navigation", exact: true })
    : page.getByRole("navigation", { name: "Main navigation", exact: true });
}
function selector(page: Page) {
  return page
    .locator(
      page.viewportSize()!.width < 1024
        ? ".app-mobile-switcher"
        : ".app-sidebar",
    )
    .getByRole("combobox", { name: "Current trip" });
}
test("stage-aware navigation, trip Overview switching, More and account links", async ({
  page,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  for (const [id, fourth, displaced] of [
    ["upcoming", "Prep", "Map"],
    ["active", "Map", "Prep"],
    ["past", "Map", "Prep"],
  ]) {
    await selector(page).selectOption(id);
    await expect(page).toHaveURL(new RegExp(`/trips/${id}\\?view=hub$`));
    await expect(nav(page).getByRole("link")).toHaveText([
      "Overview",
      "Itinerary",
      "Bookings",
      fourth,
    ]);
    await expect(
      page.locator(".overview-tabs,.money-navigation,.itinerary-trip-links"),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Shared with/ }),
    ).toBeVisible();
    const actions = page.getByLabel("Trip actions", { exact: true });
    await actions.click();
    await expect(
      page.getByRole("link", { name: "Edit trip", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Manage destinations", exact: true }),
    ).toBeVisible();
    if (id === "past")
      await expect(
        page.getByRole("button", { name: "Share trip", exact: true }),
      ).toHaveCount(0);
    else
      await expect(
        page.getByRole("button", { name: "Share trip", exact: true }),
      ).toBeVisible();
    await actions.press("Escape");
    await page.screenshot({
      path: `tests/screenshots/batch01/${info.project.name}/${id}.png`,
      fullPage: info.project.name !== "mobile",
    });
    const more = page
      .locator(
        info.project.name === "mobile"
          ? ".app-workspace > .app-mobile-nav"
          : ".app-desktop-more",
      )
      .getByText("More", { exact: true });
    await more.click();
    const panel = page.locator(
      info.project.name === "mobile"
        ? ".app-workspace > .app-mobile-nav .app-more-panel"
        : ".app-desktop-more .app-more-panel",
    );
    for (const name of [
      displaced,
      "Documents",
      "Budget",
      "Packing",
      "Destinations",
      "Stays",
      "People",
      "Offline",
    ])
      await expect(
        panel.getByRole("link", { name, exact: true }),
      ).toBeVisible();
    await more.press("Escape");
  }
  await page.getByRole("button", { name: /Open account menu/ }).click();
  for (const name of [
    "My Trips",
    "Create a Trip",
    "Settings",
    "Help & Support",
  ])
    await expect(
      page.getByRole("menuitem", { name, exact: true }),
    ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("midnight and resume move navigation without changing route or unsaved input; back/forward restore explicit trip", async ({
  page,
}) => {
  await mount(page, "/trips/upcoming?view=bookings");
  await page.getByLabel("Unsaved note").fill("Keep this edit");
  await page.clock.setSystemTime(new Date("2026-12-09T23:59:30Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    nav(page).getByRole("link", { name: "Prep", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(30000);
  await expect(
    nav(page).getByRole("link", { name: "Map", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/view=bookings/);
  await expect(page.getByLabel("Unsaved note")).toHaveValue("Keep this edit");
  await selector(page).selectOption("past");
  await expect(page).toHaveURL(/past\?view=hub$/);
  await page.goBack();
  await expect(selector(page)).toHaveValue("upcoming");
  await page.goForward();
  await expect(selector(page)).toHaveValue("past");
});

test("no-trip welcome and past-only accounts retain navigation and creation access", async ({
  page,
}) => {
  await mount(page, "/?empty");
  await expect(
    page.getByRole("heading", { name: "Welcome to Pfew" }),
  ).toBeVisible();
  const control = selector(page);
  await expect(control).toBeDisabled();
  await page.getByRole("button", { name: /Open account menu/ }).click();
  await expect(
    page.getByRole("menuitem", { name: "Create a Trip", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    history.replaceState({}, "", "/?past-only");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(control).toHaveValue("past");
  await expect(page).toHaveURL(/\?past-only$/);
  await expect(
    nav(page).getByRole("link", { name: "Map", exact: true }),
  ).toBeVisible();
});

test("refreshed trip dates update navigation without replacing an edited page", async ({
  page,
}) => {
  await mount(page, "/trips/upcoming?view=bookings");
  await page.getByLabel("Unsaved note").fill("Keep the unsaved details");
  await expect(
    nav(page).getByRole("link", { name: "Prep", exact: true }),
  ).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("fixture:date-edit", {
        detail: { start_date: "2026-12-01", end_date: "2026-12-06" },
      }),
    ),
  );
  await expect(
    nav(page).getByRole("link", { name: "Map", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Unsaved note")).toHaveValue(
    "Keep the unsaved details",
  );
  await expect(page).toHaveURL(/upcoming\?view=bookings$/);
});
