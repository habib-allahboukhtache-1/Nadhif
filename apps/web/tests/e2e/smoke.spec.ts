import { expect, test } from "@playwright/test";

const LOCALE_ROUTES = [
  "/en",
  "/en/map",
  "/en/report/new",
  "/en/sites/site-algiers-01",
  "/en/impact",
  "/en/about",
  "/en/brand",
  "/en/design",
];

for (const route of LOCALE_ROUTES) {
  test(`${route} renders with a main landmark`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("main#main-content")).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
  });
}

test("redirects the root path to a locale", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(en|fr|ar)$/);
});

test("arabic locale renders right-to-left", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("skip link becomes visible on keyboard focus", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: /skip to main content/i });
  await expect(skip).toBeFocused();
});

test("unknown site id shows the localized not-found state", async ({ page }) => {
  // Phase 2 fetches site detail client-side, so the shell answers 200 and the
  // not-found state is rendered by the client view. A server-side 404 check
  // would require making this route dynamic and duplicating the query.
  const response = await page.goto("/en/sites/does-not-exist");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Site not found")).toBeVisible();
});
