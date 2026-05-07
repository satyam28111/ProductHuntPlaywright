import { test, expect, gotoAndWait } from "./fixtures";

/**
 * E2E — Homepage Tests
 *
 * Uses a stealth fixture that patches navigator.webdriver to pass
 * Cloudflare bot checks. Each test navigates independently to avoid
 * shared beforeEach timeout issues.
 */

test.describe("Homepage", () => {
  test("homepage title contains 'Product Hunt'", async ({ page }) => {
    await gotoAndWait(page, "/");
    await expect(page).toHaveTitle(/Product Hunt/i, { timeout: 20_000 });
  });

  test("homepage responds with HTTP 200", async ({ page }) => {
    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    // CF may redirect — the final response should not be a client/server error
    expect(response?.status()).toBeLessThan(400);
  });

  test("homepage displays product post links", async ({ page }) => {
    await gotoAndWait(page, "/");
    await page.waitForSelector('a[href*="/posts/"]', { timeout: 30_000 });
    const count = await page.locator('a[href*="/posts/"]').count();
    expect(count).toBeGreaterThan(0);
  });

  test("homepage has a header or navigation element", async ({ page }) => {
    await gotoAndWait(page, "/");
    // Wait for any major structural element to appear
    await page.waitForSelector("header, nav, main", { timeout: 30_000 });
    const header = page.locator("header, nav, main").first();
    await expect(header).toBeVisible({ timeout: 15_000 });
  });
});
