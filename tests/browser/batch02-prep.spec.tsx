import { test, expect, type Page } from "@playwright/test";
import { build } from "vite";
import { resolve, dirname } from "node:path";
import { tripOverview } from "../../lib/trip-overview";
import { overviewData } from "../fixtures/trip-overview";
import {
  batch02Trip as trip,
  batch02OtherTrip,
  batch02Segments,
  batch02Bookings,
  batch02Tasks,
} from "../fixtures/batch02-data";
let bundle = "",
  css = "";
test.beforeAll(async () => {
  test.setTimeout(180000);
  const runtime = resolve("tests/fixtures/batch01-navigation.tsx");
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "isolated-batch02-transport",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === "next/image") return "\0b02-image";
          if (["next/link", "next/navigation"].includes(source)) return runtime;
          if (importer && source.startsWith(".")) {
            const path = resolve(dirname(importer), source).replace(
              /\.[jt]sx?$/,
              "",
            );
            if (
              [
                "app/actions",
                "app/personal-prep-actions",
                "app/trip-map-actions",
              ].some((p) => path === resolve(p))
            )
              return "\0b02-actions";
          }
        },
        load(id) {
          if (id === "\0b02-image")
            return "import{createElement}from'react';export default function Image(p){return createElement('img',p)}";
          if (id === "\0b02-actions")
            return "export async function logout(){};export async function changePersonalPrep(){return {error:'Use isolated fixture storage'}};export async function reorderDestinations(){return {}}";
        },
      },
    ],
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      __B02_MODELS__: JSON.stringify(
        Object.fromEntries(
          [trip, batch02OtherTrip].map((t) => [
            t.id,
            tripOverview(
              t,
              t.id === trip.id ? batch02Segments : [],
              overviewData({
                bookings: t.id === trip.id ? batch02Bookings : [],
                tasks: t.id === trip.id ? batch02Tasks : [],
              }),
              new Date("2027-04-25T12:00:00Z"),
            ),
          ]),
        ),
      ),
    },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve("tests/fixtures/batch02-browser.tsx"),
        formats: ["iife"],
        name: "Batch02Fixture",
      },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });
  const output = (Array.isArray(result) ? result : [result]).flatMap((r) =>
    "output" in r ? r.output : [],
  );
  bundle = output
    .filter((x) => x.type === "chunk")
    .map((x) => x.code)
    .join("\n");
  css = output
    .filter((x) => x.type === "asset" && x.fileName.endsWith(".css"))
    .map((x) => (x.type === "asset" ? String(x.source) : ""))
    .join("\n");
});
async function mount(page: Page, view = "hub", clear = true, id = trip.id) {
  await page.route("**/rest/v1/**", (r) => r.abort());
  // Exercise the real MapLibre canvas and saved coordinates with a local style;
  // screenshots need no external tile provider or live application data.
  await page.route("https://tiles.openfreemap.org/**", (r) =>
    r.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#e4edf0" },
          },
        ],
      },
    }),
  );
  await page.goto("/login");
  const styles = await page
    .locator("link[rel=stylesheet]")
    .evaluateAll((ls) => ls.map((l) => (l as HTMLLinkElement).href));
  await page.clock.install({ time: new Date("2027-04-25T12:00:00Z") });
  await page.evaluate(
    ({ clear, route }) => {
      if (clear) localStorage.clear();
      history.replaceState({}, "", route);
    },
    { clear, route: `/trips/${id}?view=${view}` },
  );
  await page.setContent(
    '<html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
      styles.map((s) => `<link rel="stylesheet" href="${s}">`).join("") +
      '</head><body><div id="fixture-root"></div></body></html>',
  );
  await page.addStyleTag({ content: css });
  await page.addScriptTag({
    content: 'globalThis.process={env:{NODE_ENV:"production"},browser:true};',
  });
  await page.addScriptTag({ content: bundle });
}
function nav(page: Page) {
  return page.getByRole("navigation", {
    name:
      page.viewportSize()!.width < 1024
        ? "Mobile navigation"
        : "Main navigation",
    exact: true,
  });
}
test("Overview, Prep and Packing layouts, saved suggestions and personal edits", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);
  await expect(page.getByText("6 days to go", { exact: true })).toHaveCount(1);
  await expect(
    page
      .getByRole("region", { name: "Due for your attention" })
      .getByText("Payment · Maison des Berges"),
  ).toBeVisible();
  await expect(page.locator(".overview-modules,.overview-glance")).toHaveCount(
    0,
  );
  const map = page.getByRole("button", { name: /Your trip map/ });
  await expect(map).toHaveAttribute(
    "aria-expanded",
    info.project.name === "mobile" ? "false" : "true",
  );
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `tests/screenshots/batch02/${info.project.name}/overview.png`,
    fullPage: true,
  });
  await nav(page).getByRole("link", { name: "Prep", exact: true }).click();
  const transport = page
    .locator(".prep-suggestion")
    .filter({ hasText: "Paris → Lyon" });
  await expect(transport).toContainText("No transport added");
  await transport.getByRole("button", { name: "Not relevant" }).click();
  await expect(transport).toHaveCount(0);
  await page
    .getByLabel("Reminder", { exact: true })
    .fill("Arrange a key for the sitter");
  await page.getByLabel("Due date (optional)").fill("2027-04-28");
  await page.getByRole("button", { name: "Add reminder", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: /Arrange a key/ }),
  ).toBeVisible();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `tests/screenshots/batch02/${info.project.name}/prep.png`,
    fullPage: true,
  });
  await page
    .getByRole("navigation", { name: "Preparation sections" })
    .getByRole("link", { name: "Packing" })
    .click();
  await expect(
    page.getByRole("heading", { name: "0 / 7 packed" }),
  ).toBeVisible();
  const shirt = page.getByRole("group", { name: "Shirts", exact: true });
  await shirt.getByRole("checkbox").check();
  await page
    .getByRole("group", { name: "Charger", exact: true })
    .getByRole("checkbox")
    .check();
  await expect(
    page.getByRole("heading", { name: "2 / 7 packed" }),
  ).toBeVisible();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `tests/screenshots/batch02/${info.project.name}/packing.png`,
    fullPage: true,
  });
  await shirt.getByLabel("Actions for Shirts").click();
  await shirt.getByRole("button", { name: "Delete Shirts" }).click();
  await expect(shirt).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await mount(page, "packing", false);
  await expect(
    page.getByRole("heading", { name: "1 / 6 packed" }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Shirts", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Before you go", exact: true }).click();
  await expect(transport).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: /Arrange a key/ }),
  ).toBeVisible();
  await page.getByText("Sorted & dismissed · 1").click();
  await page.getByRole("button", { name: "Restore Paris → Lyon" }).click();
  await expect(transport).toBeVisible();
  await mount(page, "packing", false, batch02OtherTrip.id);
  await expect(
    page.getByRole("heading", { name: "0 / 7 packed" }),
  ).toBeVisible();
  await expect(page.getByText("Arrange a key for the sitter")).toHaveCount(0);
});
test("map disclosure preferences persist by trip and viewport; empty maps keep a useful destination link", async ({
  page,
}, info) => {
  await mount(page);
  const toggle = page.getByRole("button", { name: /Your trip map/ });
  const initial = info.project.name === "desktop";
  await expect(toggle).toHaveAttribute("aria-expanded", String(initial));
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", String(!initial));
  await mount(page, "hub", false);
  await expect(toggle).toHaveAttribute("aria-expanded", String(!initial));
  await page.setViewportSize({ width: initial ? 390 : 1440, height: 900 });
  await expect(toggle).toHaveAttribute("aria-expanded", String(!initial));
  await mount(page, "hub", false, batch02OtherTrip.id);
  const emptyToggle = page.getByRole("button", { name: /Your trip map/ });
  if ((await emptyToggle.getAttribute("aria-expanded")) === "false")
    await emptyToggle.click();
  await expect(
    page.getByText("Add destinations to see your trip on the map."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review destinations" }),
  ).toHaveAttribute("href", `/trips/${batch02OtherTrip.id}?view=destinations`);
});
