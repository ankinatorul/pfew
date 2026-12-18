import { test, expect, type Page } from "@playwright/test";
import { build } from "vite";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { overviewTrip } from "../fixtures/trip-overview";
let bundle = "",
  css = "";
test.beforeAll(async () => {
  test.setTimeout(180000);
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "cleanup-isolated-read-transport",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === "next/image") return "\0cleanup-image";
          if (["next/link", "next/navigation"].includes(source))
            return resolve("tests/fixtures/cleanup-runtime.ts");
          if (importer && source.startsWith(".")) {
            const path = resolve(dirname(importer), source).replace(
              /\.[jt]sx?$/,
              "",
            );
            if (path === resolve("lib/access"))
              return resolve("tests/fixtures/cleanup-runtime.ts");
            if (
              path.startsWith(resolve("app") + "/") &&
              (path.endsWith("-actions") || path === resolve("app/actions"))
            )
              return "\0cleanup-action:" + path;
          }
        },
        load(id) {
          if (id === "\0cleanup-image")
            return "import{createElement}from'react';export default function Image(p){return createElement('img',p)}";
          if (id.startsWith("\0cleanup-action:")) {
            const source = readFileSync(
              id.replace("\0cleanup-action:", "") + ".ts",
              "utf8",
            );
            return [...source.matchAll(/export async function (\w+)/g)]
              .map(
                (m) =>
                  `export async function ${m[1]}(){throw new Error('Mutations disabled in cleanup navigation fixture')}`,
              )
              .join("\n");
          }
        },
      },
    ],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve("tests/fixtures/cleanup-browser.tsx"),
        formats: ["iife"],
        name: "CleanupFixture",
      },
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
async function mount(page: Page, route: string) {
  await page.route("**/rest/v1/**", (r) => r.abort());
  await page.goto("/login");
  const styles = await page
    .locator("link[rel=stylesheet]")
    .evaluateAll((ls) => ls.map((l) => (l as HTMLLinkElement).href));
  await page.clock.setFixedTime(new Date("2027-04-25T12:00:00Z"));
  await page.evaluate((route) => {
    localStorage.clear();
    history.replaceState({}, "", route);
  }, route);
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
function more(page: Page) {
  return page.locator(
    page.viewportSize()!.width < 1024
      ? ".app-workspace > .app-mobile-nav"
      : ".app-desktop-more",
  );
}
const base = `/trips/${overviewTrip.id}`;
test("secondary pages and account screens use the shell and their own headings on direct URLs", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [name, route, title] of [
    ["shared-prep", `${base}?view=prep&group=shared`, "Prep"],
    ["research", `${base}?view=research`, "Research"],
    ["offline", `${base}?view=offline`, "Offline"],
    ["people", `${base}?view=people`, "People"],
    ["check", `${base}?view=check`, "Trip Check"],
    ["places", `${base}?view=places`, "Saved places"],
    ["edit-trip", `${base}?view=settings`, "Edit trip"],
    ["transport", `${base}?view=transport`, "Transport"],
    ["add-plan", `${base}?view=add`, "Add a plan"],
    ["stays", `${base}?view=stays`, "Your bookings"],
    ["destinations", `${base}?view=destinations`, "Your destinations"],
    ["my-trips", "/trips", "My Trips"],
    ["settings", "/profile", "Settings"],
    ["help", "/help", "Help & Support"],
  ]) {
    await mount(page, route);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await expect(
      page.locator(
        ".trip-navigation,.overview-tabs,.money-navigation,.itinerary-trip-links,.overview-secondary-tools,.home-featured-trip",
      ),
    ).toHaveCount(0);
    await expect(
      page.locator("main > nav[aria-label='Trip sections']"),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `tests/screenshots/cleanup/${info.project.name}/${name}.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
});
test("More, account navigation and browser history keep every secondary destination reachable", async ({
  page,
}, info) => {
  await mount(page, `${base}?view=prep&group=shared`);
  await expect(
    page.getByRole("heading", { name: "Shared trip checklist" }),
  ).toBeVisible();
  await more(page).locator("summary").click();
  await expect(
    more(page).getByRole("link", { name: "Packing", exact: true }),
  ).toHaveCount(0);
  await expect(
    more(page).getByRole("link", { name: "Create a Trip", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: `tests/screenshots/cleanup/${info.project.name}/more.png`,
    fullPage: true,
  });
  await more(page).getByRole("link", { name: "Research", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Research", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Shared trip checklist" }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { level: 1, name: "Research", exact: true }),
  ).toBeVisible();
  for (const [name, route] of [
    ["Settings", "/profile"],
    ["Help & Support", "/help"],
    ["My Trips", "/trips"],
  ]) {
    await page.getByRole("button", { name: /Open account menu/ }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(route + "$"));
    await expect(
      page.getByRole("heading", { level: 1, name, exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Feature on Home" })).toHaveCount(
    0,
  );
  await page.getByRole("link", { name: new RegExp(overviewTrip.name) }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: overviewTrip.name, exact: true }),
  ).toBeVisible();
});
