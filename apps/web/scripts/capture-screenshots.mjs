/**
 * Captures the Phase 1 screenshot matrix into docs/screenshots/.
 * Requires the production server to be running: `pnpm start` (after `pnpm build`).
 *
 * Usage: pnpm --filter @nadhif/web screenshots
 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUTPUT_DIR = path.resolve(process.cwd(), "../../docs/screenshots");

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

const LANDING_MATRIX = ["en", "ar"].flatMap((locale) =>
  ["dark", "light"].flatMap((theme) =>
    Object.entries(VIEWPORTS).map(([device, viewport]) => ({
      name: `landing-${locale}-${theme}-${device}`,
      route: `/${locale}`,
      theme,
      viewport,
    })),
  ),
);

const KEY_PAGES = [
  { name: "map", route: "/en/map" },
  { name: "report-new", route: "/en/report/new" },
  { name: "site-detail", route: "/en/sites/site-algiers-01" },
  { name: "impact", route: "/en/impact" },
  { name: "brand", route: "/en/brand" },
  { name: "design-system", route: "/en/design" },
  { name: "about", route: "/en/about" },
].flatMap((page) =>
  Object.entries(VIEWPORTS).map(([device, viewport]) => ({
    ...page,
    name: `${page.name}-en-dark-${device}`,
    theme: "dark",
    viewport,
  })),
);

const SHOTS = [...LANDING_MATRIX, ...KEY_PAGES];

await mkdir(OUTPUT_DIR, { recursive: true });
const browser = await chromium.launch();

// Resolve a real seeded site id from the running app instead of hardcoding one.
let siteDetailRoute = "/en/map";
{
  const context = await browser.newContext({
    viewport: VIEWPORTS.desktop,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/en/map`, { waitUntil: "networkidle", timeout: 60_000 });
  const href = await page
    .locator('a[href*="/sites/"]')
    .first()
    .getAttribute("href", { timeout: 15_000 })
    .catch(() => null);
  if (href) siteDetailRoute = href;
  await context.close();
}

for (const shot of SHOTS) {
  const route = shot.name.startsWith("site-detail") ? siteDetailRoute : shot.route;
  const context = await browser.newContext({
    viewport: shot.viewport,
    colorScheme: shot.theme,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  await context.addInitScript((theme) => {
    window.localStorage.setItem("theme", theme);
  }, shot.theme);
  const page = await context.newPage();
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  const file = path.join(OUTPUT_DIR, `${shot.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`captured ${shot.name}.png`);
  await context.close();
}

await browser.close();
console.log(`\n${SHOTS.length} screenshots saved to ${OUTPUT_DIR}`);
