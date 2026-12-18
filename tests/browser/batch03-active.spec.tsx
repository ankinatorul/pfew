import { test, expect, type Page } from "@playwright/test";
import { build } from "vite";
import { resolve, dirname } from "node:path";
import {
  batch03Trip as trip,
  batch03Now,
  batch03Ideas,
} from "../fixtures/batch03-data";
let bundle = "",
  css = "";
test.beforeAll(async () => {
  test.setTimeout(180000);
  const result = await build({
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "isolated-batch03-actions",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === "next/image") return "\0b03-image";
          if (["next/link", "next/navigation"].includes(source))
            return resolve("tests/fixtures/batch01-navigation.tsx");
          if (importer && source.startsWith(".")) {
            const path = resolve(dirname(importer), source).replace(
              /\.[jt]sx?$/,
              "",
            );
            if (
              ["app/actions", "app/trip-map-actions"].some(
                (p) => path === resolve(p),
              )
            )
              return "\0b03-actions";
          }
        },
        load(id) {
          if (id === "\0b03-image")
            return "import{createElement}from'react';export default function Image(p){return createElement('img',p)}";
          if (id === "\0b03-actions")
            return "export async function logout(){};export async function reorderDestinations(){return {}}";
        },
      },
    ],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve("tests/fixtures/batch03-browser.tsx"),
        formats: ["iife"],
        name: "Batch03Fixture",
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
async function mount(page: Page, mode: string, clear = true) {
  await page.route("**/rest/v1/**", (r) => r.abort());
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
  await page.clock.setFixedTime(new Date(batch03Now));
  await page.evaluate(
    ({ clear, route }) => {
      if (clear) localStorage.clear();
      history.replaceState({}, "", route);
    },
    { clear, route: `/trips/${trip.id}?view=hub&mode=${mode}` },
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
test("planned, free and transition days use actual records, fit mobile/desktop and preserve saved inspiration", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 390, height: 844 });
  for (const mode of ["planned", "free", "transition"]) {
    await mount(page, mode);
    await expect(
      page.getByRole("heading", { name: trip.name, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/days to go/)).toHaveCount(0);
    await expect(
      page.getByRole("list", { name: "Today’s saved plans" }),
    ).toBeVisible();
    if (mode === "planned") {
      await expect(
        page.getByRole("link", { name: "Walk along the river", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Find a spot for lunch", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "A little inspiration for today" }),
      ).toHaveCount(0);
    } else if (mode === "free") {
      await expect(
        page.getByRole("link", {
          name: "Saved afternoon reservation",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: `Add ${batch03Ideas[0].title} to today`,
        }),
      ).toBeVisible();
    } else {
      await expect(
        page.getByText("Paris → Lyon", { exact: true }).first(),
      ).toBeVisible();
      for (const status of ["Check-out", "Check-in"])
        await expect(page.getByText(status, { exact: true })).toHaveCount(1);
      await expect(
        page.getByRole("link", { name: "Saved train to Lyon", exact: true }),
      ).toHaveCount(1);
    }
    if (info.project.name === "desktop") {
      await expect(page.locator(".pfew-map-renderer")).toBeVisible();
      await expect(
        page.locator(".pfew-map-renderer .pfew-map-state"),
      ).toHaveCount(0);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    }
    await page.evaluate(() => {
      (document.activeElement as HTMLElement)?.blur();
      scrollTo(0, 0);
    });
    await page.screenshot({
      path: `tests/screenshots/batch03/${info.project.name}/${mode}.png`,
      fullPage: true,
    });
  }
  await mount(page, "free");
  await page.getByRole("button", { name: "More inspiration" }).click();
  await expect(page.getByText(batch03Ideas[2].title)).toBeVisible();
  const button = page.getByRole("button", {
    name: `Add ${batch03Ideas[0].title} to today`,
  });
  await button.click();
  await expect(
    page
      .getByRole("list", { name: "Today’s saved plans" })
      .getByText(batch03Ideas[0].title),
  ).toHaveCount(1);
  await mount(page, "free", false);
  await expect(
    page
      .getByRole("list", { name: "Today’s saved plans" })
      .getByText(batch03Ideas[0].title),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: `Add ${batch03Ideas[0].title} to today` }),
  ).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
test("day resume, ambiguous/empty data, errors, offline and viewer permissions stay safe", async ({
  page,
}) => {
  await mount(page, "planned");
  await page.clock.setFixedTime(new Date("2027-05-03T22:01:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(/Tuesday, May 4, 2027/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Walk along the river", exact: true }),
  ).toHaveCount(0);
  await mount(page, "empty");
  await expect(
    page.getByText("Nothing planned for today. Your day is yours."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Add a plan", exact: true }),
  ).toHaveAttribute(
    "href",
    new RegExp("view=add&kind=activity&day=2027-05-03"),
  );
  await mount(page, "error");
  await expect(page.getByText(/Bookings could not be loaded/)).toBeVisible();
  await expect(
    page.getByText(/Saved inspiration couldn’t be loaded/),
  ).toBeVisible();
  await mount(page, "free");
  await page.context().setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Add ${batch03Ideas[0].title} to today` }),
  ).toBeDisabled();
  await page.context().setOffline(false);
  await mount(page, "viewer");
  await expect(
    page.getByRole("button", { name: /Add .* to today/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Add a plan", exact: true }),
  ).toHaveCount(0);
});
