import { test, expect, gotoAndWait } from "./fixtures";

/**
 * E2E — Search Tests
 *
 * Verifies that Product Hunt's search functionality works end-to-end:
 * the search UI is accessible, queries return results, and the results
 * page has correct structure. Uses no arbitrary waits.
 */

test.describe("Search", () => {
  test("search bar is present on the homepage", async ({ page }) => {
    await gotoAndWait(page, "/");

    // Product Hunt has a search button/icon in the header
    // It may be an <input> or a button that opens a modal
    const searchTrigger = page
      .locator('input[placeholder*="Search" i]')
      .or(page.locator('button[aria-label*="Search" i]'))
      .or(page.locator('a[href*="/search"]'))
      .first();

    await expect(searchTrigger).toBeVisible({ timeout: 10_000 });
  });

  test("navigating to /search?q=AI returns a results page", async ({
    page,
  }) => {
    await gotoAndWait(page, "/search?q=AI");
    await expect(page).toHaveURL(/\/search/);
  });

  test("search results page for 'AI' contains product links", async ({
    page,
  }) => {
    await gotoAndWait(page, "/search?q=AI");

    // Allow time for search results to render. Check for either posts, products, or general result links
    const resultLocator = page.locator('a[href*="/posts/"], a[href*="/products/"], a[href*="/categories/"]');
    await resultLocator.first().waitFor({ state: "visible", timeout: 25_000 });

    const count = await resultLocator.count();
    expect(count).toBeGreaterThan(0);
  });

  test("search results page for a nonsense query shows no-results message or empty list", async ({
    page,
  }) => {
    // Use a random gibberish string unlikely to match anything
    const gibberish = "xzqwq99fnoop3142";
    await gotoAndWait(page, `/search?q=${gibberish}`);

    // Either: no post links appear, or a "no results" message is shown
    const postLinks = page.locator('a[href*="/posts/"]');
    const postCount = await postLinks.count();

    const noResultsText = page
      .locator("text=/no results/i")
      .or(page.locator("text=/nothing found/i"))
      .or(page.locator("text=/couldn't find/i"));

    const hasNoResultsMessage = await noResultsText.count();

    // At least one signal of "no results" must be true
    expect(postCount === 0 || hasNoResultsMessage > 0).toBe(true);
  });
});
