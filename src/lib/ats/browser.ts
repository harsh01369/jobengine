// Playwright browser singleton for ATS automation.
//
// We keep one browser instance per process and create fresh contexts per
// application so cookies/storage from one company don't bleed into another.
// Call closeBrowser() when shutting down a long-lived job.

import { chromium, Browser, BrowserContext, Page } from "playwright";

let browser: Browser | null = null;
// Tracks an in-flight launch so concurrent callers (e.g. a user clicking
// "apply" on two opportunities before the first finishes) await the same
// browser instance instead of each independently racing past the null
// check and launching (and leaking) their own Chromium process.
let launching: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (browser && browser.isConnected()) return browser;
  if (!launching) {
    launching = chromium
      .launch({
        headless: process.env.JOBENGINE_HEADLESS !== "false",
        args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"],
      })
      .then((b) => {
        browser = b;
        return b;
      })
      .finally(() => {
        launching = null;
      });
  }
  return launching;
}

export async function getApplicationPage(): Promise<{ page: Page; context: BrowserContext }> {
  const b = await getBrowser();
  const context = await b.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
  });
  const page = await context.newPage();
  return { page, context };
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
}