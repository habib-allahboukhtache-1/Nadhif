import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

/**
 * End-to-end tests against a real Supabase backend.
 * Skip by default: set NADHIF_E2E_BACKEND=1 and run the local stack
 * (`supabase start`) with apps/web/.env.local pointing at it.
 */
const hasBackend = process.env.NADHIF_E2E_BACKEND === "1";
const FIXTURE = path.join(__dirname, "fixtures", "waste-test.png");

async function submitReport(page: Page, lat: number, lng: number) {
  await page.context().setGeolocation({ latitude: lat, longitude: lng });
  await page.goto("/en/report/new");
  await expect(page.getByRole("button", { name: "Guest" })).toBeVisible({ timeout: 20_000 });

  await page.locator('input[type="file"]').setInputFiles(FIXTURE);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review detections" })).toBeVisible();

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
  await expect(page.getByText(`${lat.toFixed(4)}, ${lng.toFixed(4)}`)).toBeVisible();

  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByRole("heading", { name: "Report submitted" })).toBeVisible({
    timeout: 30_000,
  });
}

test.describe("real Supabase flow", () => {
  test.skip(!hasBackend, "Set NADHIF_E2E_BACKEND=1 with a running Supabase backend");
  test.use({
    permissions: ["geolocation"],
    geolocation: { latitude: 36.7538, longitude: 3.0588 },
  });

  test("silent guest sign-in, report submission and detail page", async ({ page }) => {
    const lat = 36.7 + Math.random() * 0.02;
    const lng = 2.9 + Math.random() * 0.02;
    await submitReport(page, lat, lng);

    await page.getByRole("link", { name: "View the site" }).click();
    await expect(page).toHaveURL(/\/en\/sites\//);
    await expect(page.getByRole("heading", { name: /Dumping site NDH-/ })).toBeVisible();
    await expect(page.getByText("Reported").first()).toBeVisible();
  });

  test("a new report reaches another tab through Realtime", async ({ page, context }) => {
    const lat = 36.71 + Math.random() * 0.02;
    const lng = 2.91 + Math.random() * 0.02;

    await page.goto("/en/map");
    const listItems = page.locator("ul[aria-label='Ranked sites'] > li");
    await expect(listItems.first()).toBeVisible({ timeout: 20_000 });
    const before = await listItems.count();

    const second = await context.newPage();
    await submitReport(second, lat, lng);

    // Realtime invalidation is throttled (1.5s) then the list refetches.
    await expect.poll(async () => listItems.count(), { timeout: 25_000 }).toBeGreaterThan(before);
    await second.close();
  });
});
