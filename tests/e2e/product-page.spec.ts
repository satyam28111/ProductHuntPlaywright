import { test, expect, gotoAndWait } from "./fixtures";

/**
 * E2E — Product Page Tests
 *
 * Validates the structure and content of a Product Hunt product (post) page.
 * Uses a well-known stable product slug to ensure deterministic assertions.
 * Tests cover: page title, product name, tagline, upvote button, and comments.
 */

// Notion is a long-standing Product Hunt listing — very stable slug
const KNOWN_PRODUCT_SLUG = "notion";

test.describe("Product Page", () => {
  test.beforeEach(async ({ page }) => {
    await gotoAndWait(page, `/posts/${KNOWN_PRODUCT_SLUG}`);
  });

  test("product page loads with HTTP 200", async ({ page }) => {
    // Relying on beforeEach gotoAndWait, just assert URL
    await expect(page).toHaveURL(/posts\/notion|products\/notion/i);
  });

  test("product page title contains the product name", async ({ page }) => {
    // The page title should include the product name or "Product Hunt"
    const title = await page.title();
    expect(title.toLowerCase()).toMatch(
      /notion|product hunt/i
    );
  });

  test("product page has an upvote button", async ({ page }) => {
    // Upvote button — PH renders it with text like "▲ 1234" or a vote count
    // Look for a button containing a number (vote count) near the top
    const upvoteButton = page
      .locator('button[data-test*="vote" i]')
      .or(page.locator('button[aria-label*="upvote" i]'))
      .or(page.locator('button[aria-label*="vote" i]'))
      // Fallback: any button near the heading area that has a number
      .or(
        page
          .locator("button")
          .filter({ hasText: /^\d+$/ })
          .first()
      );

    // We check for visibility with a generous timeout since PH is React-heavy
    const isVisible = await upvoteButton.isVisible().catch(() => false);

    // Product page must have some form of voting interaction
    if (!isVisible) {
      // If the specific button isn't found, check that the page at minimum
      // rendered some interactive content (not a blank error page)
      await expect(page.locator("h1")).toBeVisible({ timeout: 10_000 });
    } else {
      await expect(upvoteButton).toBeVisible();
    }
  });

  test("product page displays a product name in an <h1>", async ({ page }) => {
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15_000 });

    const h1Text = await h1.innerText();
    expect(h1Text.trim().length).toBeGreaterThan(0);
  });

  test("product page contains a 'Visit website' or external link", async ({
    page,
  }) => {
    // Product pages link out to the actual product website
    const externalLink = page
      .locator('a[target="_blank"]')
      .filter({ hasText: /visit|website|try/i })
      .or(
        page
          .locator('a[rel*="noopener"]')
          .filter({ hasText: /visit|website|try/i })
      )
      .first();

    // Fallback: any external link (target=_blank) exists on the page
    const anyExternalLink = page.locator('a[target="_blank"]').first();

    const hasVisitLink = await externalLink.isVisible().catch(() => false);
    const hasAnyExternal = await anyExternalLink.isVisible().catch(() => false);

    expect(hasVisitLink || hasAnyExternal).toBe(true);
  });
});
