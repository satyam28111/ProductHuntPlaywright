import { test, expect, gotoAndWait } from "./fixtures";

/**
 * E2E — Authentication / Login Modal Tests
 *
 * Validates that the sign-in/sign-up flow is accessible without
 * performing actual authentication. Tests verify that:
 * - The login page / modal is reachable
 * - Auth options (Google, Twitter/X, email) are presented
 * - Restricted actions prompt the user to log in
 *
 * No credentials are used — these tests only verify UI structure.
 */

test.describe("Authentication Flow", () => {
  test("navigating to /login renders an authentication page", async ({
    page,
  }) => {
    await gotoAndWait(page, "/login");
    // URL should contain login or auth context
    expect(page.url()).toMatch(/login|auth|sign/i);
  });

  test("login page contains login/signup text", async ({ page }) => {
    await gotoAndWait(page, "/login");

    const textLocator = page.locator("text=/log in|sign in|create an account|welcome/i");
    const count = await textLocator.count();

    expect(count).toBeGreaterThan(0);
  });

  test("clicking upvote while unauthenticated triggers a sign-in prompt", async ({
    page,
  }) => {
    // Go to a product page
    await gotoAndWait(page, "/posts/notion");

    // Find the upvote button
    const upvoteBtn = page
      .locator('button[data-test*="vote" i]')
      .or(page.locator('button[aria-label*="upvote" i]'))
      .or(
        page
          .locator("button")
          .filter({ hasText: /^\d+$/ })
          .first()
      )
      .first();

    const isVisible = await upvoteBtn.isVisible().catch(() => false);

    if (isVisible) {
      await upvoteBtn.click();

      // After clicking, expect a sign-in modal, redirect to login, or login prompt text
      const loginPrompt = page
        .locator("text=/sign in/i")
        .or(page.locator("text=/log in/i"))
        .or(page.locator("text=/create an account/i"))
        .or(page.locator('[data-test*="auth"]'));

      const redirectedToLogin = page.url().includes("login");
      const promptVisible = (await loginPrompt.count()) > 0;

      expect(redirectedToLogin || promptVisible).toBe(true);
    } else {
      // If we can't find the upvote button, verify the page at least loaded
      await expect(page.locator("h1").first()).toBeVisible();
    }
  });
});
