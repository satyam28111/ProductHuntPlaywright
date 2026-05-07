/**
 * Global Setup — Cloudflare Session Bootstrap
 *
 * Runs ONCE before all tests. Navigates to Product Hunt in headed mode
 * and saves the browser storage state (including CF cookies) to a file.
 * All tests then reuse this state — no CF challenge per-test.
 *
 * Run manually if the session expires:
 *   bunx playwright test --global-setup ./tests/e2e/global-setup.ts
 *
 * Or just run: bun run test:e2e (global setup runs automatically)
 */

import { chromium } from "@playwright/test";
import path from "path";
import fs from "fs";

const STATE_FILE = path.join(process.cwd(), ".auth", "producthunt.json");

async function globalSetup() {
  // If we have a recent saved state (< 1 hour old), reuse it
  if (fs.existsSync(STATE_FILE)) {
    const stat = fs.statSync(STATE_FILE);
    const ageMs = Date.now() - stat.mtimeMs;
    const ONE_HOUR = 60 * 60 * 1000;
    if (ageMs < ONE_HOUR) {
      console.log(
        `[global-setup] Reusing cached CF session (${Math.round(ageMs / 1000)}s old)`
      );
      return;
    }
  }

  console.log("[global-setup] Bootstrapping Cloudflare session...");

  const browser = await chromium.launch({
    headless: false, // Must be headed to solve CF Turnstile challenge
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--window-size=1280,720",
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();

  // Patch webdriver flag
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", {
      get: () => undefined,
      configurable: true,
    });
  });

  await page.goto("https://www.producthunt.com", {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });

  // Wait until the CF challenge is gone (user may need to click "Verify")
  console.log(
    "[global-setup] Waiting for CF challenge to resolve (may need manual click)..."
  );

  await page
    .waitForFunction(
      () =>
        !document.title.toLowerCase().includes("just a moment") &&
        !document.title.toLowerCase().includes("checking") &&
        document.title.trim().length > 0,
      { timeout: 120_000, polling: 1000 }
    )
    .catch((e) => {
      console.warn(
        "[global-setup] CF challenge did not resolve automatically:",
        e.message
      );
    });

  // Give PH a moment to set all cookies
  await page.waitForTimeout(2000);

  // Save full browser state (cookies + localStorage)
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  await context.storageState({ path: STATE_FILE });
  console.log(`[global-setup] Session saved to ${STATE_FILE}`);

  await browser.close();
}

export default globalSetup;
