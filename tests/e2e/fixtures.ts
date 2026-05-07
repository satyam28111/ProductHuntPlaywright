import { test as base, expect } from "@playwright/test";

/**
 * Stealth fixture — patches navigator.webdriver and other fingerprint
 * signals BEFORE any navigation. The CF session cookies are injected
 * via storageState in playwright.config.ts (set in global-setup.ts).
 */
export const test = base.extend<{ page: import("@playwright/test").Page }>({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", {
        get: () => undefined,
        configurable: true,
      });
      Object.defineProperty(navigator, "plugins", {
        get: () => [
          { name: "Chrome PDF Plugin" },
          { name: "Chrome PDF Viewer" },
          { name: "Native Client" },
        ],
        configurable: true,
      });
      Object.defineProperty(navigator, "languages", {
        get: () => ["en-US", "en"],
        configurable: true,
      });
      // @ts-ignore
      if (!window.chrome) {
        // @ts-ignore
        window.chrome = { runtime: {} };
      }
    });
    await use(page);
  },
});

export { expect };

/**
 * Navigate to a URL and gracefully handle any residual CF pages.
 * With storageState set, CF challenges should not appear.
 */
export async function gotoAndWait(
  page: import("@playwright/test").Page,
  url: string
) {
  await page.goto(url, { waitUntil: "domcontentloaded" });

  // If CF still shows (e.g. session expired), wait up to 10s for it to pass
  const title = await page.title();
  if (
    title.toLowerCase().includes("just a moment") ||
    title.toLowerCase().includes("checking")
  ) {
    await page
      .waitForFunction(
        () =>
          !document.title.toLowerCase().includes("just a moment") &&
          !document.title.toLowerCase().includes("checking") &&
          document.title.trim().length > 0,
        { timeout: 30_000, polling: 1500 }
      )
      .catch(() => {});
  }
}
