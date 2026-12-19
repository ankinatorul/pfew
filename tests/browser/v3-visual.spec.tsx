import {
  test,
  expect,
  type Page,
  type PageScreenshotOptions,
} from "@playwright/test";
import { build } from "vite";
import { dirname, resolve } from "node:path";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { ids, destinations } from "../fixtures/v3-data";
let bundle = "",
  css = "";
test.beforeAll(async () => {
  test.setTimeout(180000);
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "v3-isolated-test-transport",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === "next/image") return "\0v3-image";
          if (["next/link", "next/navigation"].includes(source))
            return resolve("tests/fixtures/v3-runtime.tsx");
          if (importer && source.startsWith(".")) {
            const path = resolve(dirname(importer), source).replace(
              /\.[jt]sx?$/,
              "",
            );
            if (path === resolve("lib/access"))
              return resolve("tests/fixtures/v3-runtime.tsx");
            if (
              path.startsWith(resolve("app") + "/") &&
              (path.endsWith("-actions") || path === resolve("app/actions"))
            )
              return "\0v3-actions:" + path;
          }
        },
        load(id) {
          if (id === "\0v3-image")
            return "import{createElement}from'react';export default function Image(p){return createElement('img',p)}";
          if (id.startsWith("\0v3-actions:")) {
            const source = readFileSync(
              id.replace("\0v3-actions:", "") + ".ts",
              "utf8",
            );
            return [...source.matchAll(/export async function (\w+)/g)]
              .map((m) =>
                [
                  "changePersonalPrep",
                  "saveManagedBooking",
                  "removeManagedBooking",
                  "changeItinerary",
                  "saveTripDraft",
                  "finalizeTripDraft",
                  "logout",
                ].includes(m[1])
                  ? `export {${m[1]}} from ${JSON.stringify(resolve("tests/fixtures/v3-runtime.tsx"))}`
                  : `export async function ${m[1]}(){return {error:'Action unavailable in isolated visual fixture'}}`,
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
        entry: resolve("tests/fixtures/v3-browser.tsx"),
        formats: ["iife"],
        name: "V3Fixture",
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
async function capture(page: Page, options: PageScreenshotOptions) {
  const paint = async () => {
    await page.bringToFront();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  await paint();
  try {
    return await page.screenshot(options);
  } catch (error) {
    if (!String(error).includes("Unable to capture screenshot")) throw error;
    await paint();
    return page.screenshot(options);
  }
}
async function mount(page: Page, route: string, date = "2026-12-18T02:00:00Z") {
  await page.route("**/rest/v1/**", (r) => r.abort());
  await page.route("https://tiles.openfreemap.org/styles/**", (r) =>
    r.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#e6eee9" },
          },
        ],
      },
    }),
  );
  const response = await page.request.get("/login");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  const styles = [
    ...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g),
  ].map((m) => new URL(m[1], "http://127.0.0.1:3000").href);
  expect(styles.length).toBeGreaterThan(0);
  await page.route("**/v3-fixture", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>V3 component fixture</title>",
    }),
  );
  await page.goto("/v3-fixture");
  await page.clock.setFixedTime(new Date(date));
  await page.evaluate((route) => {
    sessionStorage.clear();
    localStorage.clear();
    history.replaceState({}, "", route);
  }, route);
  await page.setContent(
    '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
      styles.map((s) => `<link rel="stylesheet" href="${s}">`).join("") +
      '</head><body><div id="fixture-root"></div></body></html>',
  );
  await page.addStyleTag({ content: css });
  await page.addScriptTag({
    content: 'globalThis.process={env:{NODE_ENV:"production"},browser:true};',
  });
  await page.addScriptTag({ content: bundle });
  await expect(page.locator(".app-main")).toBeVisible();
  if (page.viewportSize()!.width <= 700)
    await expect(page.locator(".app-sidebar")).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
}
const cases = [
  {
    name: "upcoming",
    current: "upcoming",
    screen: "overview",
    route: `/trips/${ids.upcoming}?view=hub`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "active-planned",
    current: "active",
    screen: "overview",
    route: `/trips/${ids.active}?view=hub`,
    date: "2026-12-28T02:00:00Z",
    day: "planned",
  },
  {
    name: "active-free",
    current: "active",
    screen: "overview",
    route: `/trips/${ids.active}?view=hub`,
    date: "2026-12-29T02:00:00Z",
    day: "free",
  },
  {
    name: "active-transit",
    current: "active",
    screen: "overview",
    route: `/trips/${ids.active}?view=hub`,
    date: "2026-12-30T02:00:00Z",
    day: "transition",
  },
  {
    name: "completed",
    current: "past",
    screen: "overview",
    route: `/trips/${ids.past}?view=hub`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "itinerary",
    current: "active",
    screen: "itinerary",
    route: `/trips/${ids.active}?view=itinerary&day=2026-12-28`,
    date: "2026-12-28T02:00:00Z",
  },
  {
    name: "bookings",
    current: "upcoming",
    screen: "bookings",
    route: `/trips/${ids.upcoming}?view=bookings`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "manual-booking",
    current: "upcoming",
    screen: "bookings",
    route: `/trips/${ids.upcoming}?view=bookings`,
    date: "2026-12-18T02:00:00Z",
    editor: true,
  },
  {
    name: "prep",
    current: "upcoming",
    screen: "prep",
    route: `/trips/${ids.upcoming}?view=prep`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "packing",
    current: "upcoming",
    screen: "prep",
    route: `/trips/${ids.upcoming}?view=packing`,
    date: "2026-12-18T02:00:00Z",
    packing: true,
  },
  {
    name: "more",
    current: "upcoming",
    screen: "more",
    route: `/trips/${ids.upcoming}?view=more`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "create-trip",
    current: "upcoming",
    screen: "create",
    route: "/trips/new",
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "more-active",
    current: "active",
    screen: "more",
    route: `/trips/${ids.active}?view=more`,
    date: "2026-12-28T02:00:00Z",
  },
  {
    name: "map",
    current: "upcoming",
    screen: "map",
    route: `/trips/${ids.upcoming}?view=map`,
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "my-trips",
    current: "upcoming",
    screen: "trips",
    route: "/trips",
    date: "2026-12-18T02:00:00Z",
  },
  {
    name: "create-destinations",
    current: "upcoming",
    screen: "create",
    route: "/trips/new",
    date: "2026-12-18T02:00:00Z",
    createStage: 2,
  },
  {
    name: "create-bookings",
    current: "upcoming",
    screen: "create",
    route: "/trips/new",
    date: "2026-12-18T02:00:00Z",
    createStage: 3,
  },
];
for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
  { name: "small-mobile", width: 320, height: 844 },
])
  test(`V3 visual comparisons at ${viewport.name}`, async ({ page }, info) => {
    test.skip(
      info.project.name !== "desktop",
      "Three explicit viewports are captured by one project.",
    );
    test.setTimeout(240000);
    await page.setViewportSize(viewport);
    const base = resolve("tests/screenshots/v3");
    const metrics: unknown[] = [];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const c of cases) {
      const ref = await page.context().newPage();
      await ref.setViewportSize(viewport);
      await ref.setContent(
        readFileSync(
          `tests/references/v3/${viewport.name === "desktop" ? "desktop" : "mobile"}.html`,
          "utf8",
        ),
      );
      await ref.evaluate((c) => {
        window.eval(
          `current=${JSON.stringify(c.current)};page=${JSON.stringify(c.screen)};activeDay=${JSON.stringify(c.day || "planned")};day=activeDay;prepTab=${JSON.stringify(c.packing ? "pack" : "prep")};${c.screen === "create" ? "go('create')" : "render()"};`,
        );
        if (c.createStage)
          window.eval(
            `creation={name:"Tropical holiday",start:"2026-12-26",end:"2027-01-15",destinations:["Bangkok"],bookings:[],uploads:[]};createStep=${c.createStage};render()`,
          );
        if (c.editor) window.eval("openBooking()");
      }, c);
      if (c.screen === "more") {
        await capture(ref, {
          path: `${base}/reference/${viewport.name}/${c.name}-original.png`,
        });
        await ref
          .locator("#content>section")
          .last()
          .evaluate((n) => n.remove());
      }
      await ref.evaluate(() => document.fonts.ready);
      await capture(ref, {
        path: `${base}/reference/${viewport.name}/${c.name}.png`,
      });
      await mount(page, c.route, c.date);
      await expect(page.locator("#content")).not.toBeEmpty();
      if (c.createStage) await creationStage(page, c.createStage);
      if (c.editor)
        await page
          .getByRole("button", { name: "+ Add booking", exact: true })
          .click();
      if (c.name === "upcoming" || c.name === "completed")
        await page.waitForTimeout(600);
      await expect(page.locator("[role=alert]")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        c.name + " viewport overflow",
      ).toBe(true);
      if (viewport.width <= 700)
        await expect(page.locator(".app-sidebar")).toBeHidden();
      await expect(page.getByText("Preview scenarios")).toHaveCount(0);
      await capture(page, {
        path: `${base}/app/${viewport.name}/${c.name}.png`,
      });
      const measure = async (p: Page) =>
        p.evaluate(() => ({
          bodyFont: getComputedStyle(
            document.querySelector(".app-shell") || document.body,
          ).font,
          main: (
            document.querySelector(".app-main") ||
            document.querySelector("main")
          )
            ?.getBoundingClientRect()
            .toJSON(),
          heading: [...document.querySelectorAll("h1,h2,h3")]
            .filter((n) => n.getClientRects().length)
            .slice(0, 5)
            .map((n) => ({
              text: n.textContent,
              rect: n.getBoundingClientRect().toJSON(),
              font: getComputedStyle(n).font,
            })),
          fields: [...document.querySelectorAll("input,select")]
            .filter((n) => n.getClientRects().length)
            .map((n) => ({
              name: n.getAttribute("name"),
              font: getComputedStyle(n).font,
              rect: n.getBoundingClientRect().toJSON(),
            })),
          buttons: [...document.querySelectorAll("button")]
            .filter((n) => n.getClientRects().length)
            .slice(0, 8)
            .map((n) => ({
              text: n.textContent,
              rect: n.getBoundingClientRect().toJSON(),
            })),
        }));
      if (c.name === "more") {
        const platformFonts = async (p: Page) => {
          const cdp = await p.context().newCDPSession(p);
          await cdp.send("DOM.enable");
          await cdp.send("CSS.enable");
          const { root } = await cdp.send("DOM.getDocument");
          const { nodeId } = await cdp.send("DOM.querySelector", {
            nodeId: root.nodeId,
            selector: "#content h1",
          });
          const fonts = await cdp.send("CSS.getPlatformFontsForNode", {
            nodeId,
          });
          await cdp.detach();
          return fonts;
        };
        writeFileSync(
          `${base}/${viewport.name}-fonts.json`,
          JSON.stringify(
            {
              reference: await platformFonts(ref),
              app: await platformFonts(page),
            },
            null,
            2,
          ),
        );
      }
      metrics.push({
        screen: c.name,
        reference: await measure(ref),
        app: await measure(page),
      });
      const pair = await page.context().newPage();
      await pair.setViewportSize({
        width: viewport.width * 2,
        height: viewport.height + 32,
      });
      const data = (kind: string) =>
        "data:image/png;base64," +
        readFileSync(`${base}/${kind}/${viewport.name}/${c.name}.png`).toString(
          "base64",
        );
      await pair.setContent(
        `<body style="margin:0;font:14px Arial;background:#fff"><div style="display:grid;grid-template-columns:1fr 1fr;height:32px;align-items:center;text-align:center"><b>Approved HTML</b><b>Pfew implementation</b></div><div style="display:flex"><img width="${viewport.width}" height="${viewport.height}" src="${data("reference")}"><img width="${viewport.width}" height="${viewport.height}" src="${data("app")}"></div></body>`,
      );
      await pair
        .locator("img")
        .evaluateAll((imgs) =>
          Promise.all(imgs.map((i) => (i as HTMLImageElement).decode())),
        );
      await capture(pair, {
        path: `${base}/comparisons/${viewport.name}/${c.name}.png`,
      });
      await pair.close();
      await ref.close();
    }
    mkdirSync(base, { recursive: true });
    writeFileSync(
      `${base}/${viewport.name}-metrics.json`,
      JSON.stringify(metrics, null, 2),
    );
    expect(errors).toEqual([]);
  });

async function creationStage(page: Page, stage: number) {
  await page.route("**/api/locations?**", (r) =>
    r.fulfill({
      json: {
        results: [destinations[0]],
        worldwideAvailable: true,
        status: "ok",
      },
    }),
  );
  await page.getByLabel("Trip name", { exact: true }).fill("Tropical holiday");
  await page.getByLabel("Start date", { exact: true }).fill("2026-12-26");
  await page.getByLabel("End date", { exact: true }).fill("2027-01-15");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Destinations", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Destination", exact: true })
    .fill("Bangkok");
  await page.getByRole("option", { name: /Bangkok/ }).click();
  if (stage === 3) {
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page.getByText("Step 3 of 3")).toBeVisible();
  }
}
test("V3 trip switching, More, legacy redirects and browser history", async ({
  page,
}) => {
  await mount(page, `/trips/${ids.upcoming}?view=more`);
  const more = page.getByRole("region", { name: "More trip sections" });
  await expect(more.getByRole("link")).toHaveCount(6);
  await expect(more).not.toContainText(
    /Budget|Documents|Research|Smart Prep|Favourites/,
  );
  await more.getByRole("link", { name: "Map", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Map", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "More", exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Map", exact: true }),
  ).toBeVisible();
  const select = page.locator(
    page.viewportSize()!.width <= 700
      ? ".app-mobile-switcher select"
      : ".app-sidebar select",
  );
  await select.selectOption(ids.past);
  await expect(
    page.getByRole("heading", { name: "Another adventure in the books." }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", {
        name:
          page.viewportSize()!.width <= 700
            ? "Mobile navigation"
            : "Main navigation",
      })
      .getByRole("link", { name: "Map", exact: true }),
  ).toBeVisible();
  for (const [view, target] of [
    ["budget", "bookings"],
    ["documents", "bookings"],
    ["research", "prep"],
    ["places", "map"],
    ["offline", "hub"],
  ]) {
    await mount(page, `/trips/${ids.upcoming}?view=${view}`);
    await expect(page).toHaveURL(new RegExp(`view=${target}`));
    await expect(page.locator("[role=alert]")).toHaveCount(0);
  }
});
test("V3 booking editing, personal packing and creation save through their shared controls", async ({
  page,
}) => {
  await mount(page, `/trips/${ids.upcoming}?view=bookings`);
  await page
    .getByRole("button", { name: "Casa Vimaya Riverside", exact: true })
    .click();
  await page
    .getByLabel("Where are you staying?", { exact: true })
    .fill("My corrected stay");
  await page.getByRole("button", { name: "Save booking", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "My corrected stay", exact: true })
    .click();
  await expect(
    page.getByLabel("Where are you staying?", { exact: true }),
  ).toHaveValue("My corrected stay");
  await page.getByRole("button", { name: "Close booking editor" }).click();
  await mount(page, `/trips/${ids.upcoming}?view=packing`);
  await page.getByRole("checkbox", { name: "T-shirts", exact: true }).check();
  await expect(
    page.getByRole("heading", { name: "1 / 10 packed" }),
  ).toBeVisible();
  await mount(page, "/trips/new");
  await creationStage(page, 3);
  await page
    .getByRole("button", { name: "Create my trip", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/trips/${ids.draft}\\?view=hub`));
  await expect(page.getByRole("heading", { name: /days to go/ })).toBeVisible();
});

test("More keeps sharing, trip editing, Account and Help reachable", async ({
  page,
}, info) => {
  await mount(page, `/trips/${ids.upcoming}?view=more`);
  const more = () => page.getByRole("region", { name: "More trip sections" });
  await more().getByRole("link", { name: "Share trip", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Share trip", exact: true }),
  ).toBeVisible();
  await capture(page, {
    path: `tests/screenshots/v3/extra/${info.project.name}/share-trip.png`,
  });
  await page.getByRole("button", { name: "Close sharing" }).click();
  await more().getByRole("link", { name: "Edit trip", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Edit trip", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Trip name", { exact: true })).toHaveValue(
    "Tropical holiday",
  );
  await capture(page, {
    path: `tests/screenshots/v3/extra/${info.project.name}/edit-trip.png`,
  });
  await page.getByRole("button", { name: "Close edit trip" }).click();
  await more().getByRole("link", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Account", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Help & Support", exact: true }),
  ).toBeVisible();
  await capture(page, {
    path: `tests/screenshots/v3/extra/${info.project.name}/account.png`,
  });
});

test("Itinerary days remain compact, navigable and visible on direct late-day URLs", async ({
  page,
}) => {
  await mount(
    page,
    `/trips/${ids.active}?view=itinerary&day=2026-12-28`,
    "2026-12-28T02:00:00Z",
  );
  const strip = page.getByRole("navigation", { name: "Itinerary days" });
  await expect(strip.getByRole("button")).toHaveCount(21);
  expect(
    (await strip.getByRole("button").first().boundingBox())!.width,
  ).toBeLessThan(80);
  await strip
    .getByRole("button", { name: "Day 4 · 2026-12-29", exact: true })
    .click();
  await expect(page).toHaveURL(/day=2026-12-29/);
  await expect(page.getByText("No plans? No problem.")).toBeVisible();
  await mount(
    page,
    `/trips/${ids.active}?view=itinerary&day=2027-01-14`,
    "2026-12-28T02:00:00Z",
  );
  await expect(strip.locator('[aria-current="date"]')).toBeInViewport();
});
