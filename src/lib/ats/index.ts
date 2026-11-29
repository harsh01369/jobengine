// ATS orchestrator. Detects which platform a job URL belongs to and routes
// to the matching handler (Greenhouse / Lever / Ashby / generic). When the
// supplied URL is a job listing on an aggregator (Remotive, RemoteOK, etc.)
// rather than the ATS form itself, we follow the "Apply" link first.

import type { Page } from "playwright";
import type { ATSHandler, ATSResult, ApplicationData } from "./types";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { ashby } from "./ashby";
import { generic } from "./generic";
import { getApplicationPage } from "./browser";

const HANDLERS: ATSHandler[] = [greenhouse, lever, ashby, generic];

const KNOWN_ATS_DOMAINS = [
  "boards.greenhouse.io",
  "job-boards.greenhouse.io",
  "jobs.lever.co",
  "jobs.ashbyhq.com",
  "apply.workable.com",
  "jobs.smartrecruiters.com",
  "app.breezy.hr",
  "jobs.jobvite.com",
  "recruiting.paylocity.com",
  "careers.icims.com",
];

export interface ApplyOptions {
  // Submit the form after filling, default false (safer: user reviews and clicks submit themselves)
  autoSubmit?: boolean;
  // Max seconds to wait for navigation and form fills
  timeoutMs?: number;
}

export async function applyToOpportunity(
  url: string,
  data: ApplicationData,
  opts: ApplyOptions = {},
): Promise<ATSResult> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return {
      status: "failed",
      platform: "unknown",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
      error: `Opportunity URL is not a valid URL: ${url}`,
    };
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return {
      status: "failed",
      platform: "unknown",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
      error: `Refusing to navigate to non-http(s) URL: ${url}. Opportunity URLs come from scraped external sources and are never trusted blindly.`,
    };
  }

  const { page, context } = await getApplicationPage();
  const timeout = opts.timeoutMs ?? 60_000;

  try {
    page.setDefaultTimeout(timeout);

    await page.goto(url, { waitUntil: "domcontentloaded" });

    const formUrl = await resolveApplyUrl(page);
    if (formUrl) {
      await page.goto(formUrl, { waitUntil: "domcontentloaded" });
    }

    const finalUrl = page.url();
    const handler = await pickHandler(finalUrl, page);

    if (!handler) {
      return {
        status: "blocked",
        platform: "unknown",
        fieldsCompleted: [],
        fieldsFailed: [],
        customQuestionsFound: [],
        customQuestionsAnswered: [],
        error: `No handler matched URL ${finalUrl}. v0.2 will add LLM-driven fallback.`,
      };
    }

    const result = await handler.fill(page, data);

    if (opts.autoSubmit && result.status !== "failed" && result.status !== "blocked") {
      const submitted = await trySubmit(page);
      if (submitted) {
        result.status = "submitted";
        result.submissionUrl = page.url();
      } else {
        result.error = result.error
          ? `${result.error}; autoSubmit was requested but no submit button could be found or clicked`
          : "autoSubmit was requested but no submit button could be found or clicked";
      }
    }

    return result;
  } catch (err) {
    return {
      status: "failed",
      platform: "unknown",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

async function pickHandler(url: string, page: Page): Promise<ATSHandler | null> {
  for (const handler of HANDLERS) {
    try {
      if (await handler.detect(url, page)) return handler;
    } catch {
      // a handler that throws during detect just means "no match"
    }
  }
  return null;
}

async function resolveApplyUrl(page: Page): Promise<string | null> {
  const currentUrl = page.url();
  for (const domain of KNOWN_ATS_DOMAINS) {
    if (currentUrl.includes(domain)) return null;
  }

  // If the current page already has a substantial form, treat it as the
  // application page (no resolution needed).
  const hasForm = await page
    .evaluate(() => {
      const inputs = document.querySelectorAll(
        'input[type="text"], input[type="email"], input[type="tel"], textarea',
      );
      let visible = 0;
      for (const input of inputs) {
        const rect = (input as HTMLElement).getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) visible++;
      }
      return visible >= 2;
    })
    .catch(() => false);

  if (hasForm) return null;

  const applyUrl = await page
    .evaluate(() => {
      const candidates: { href: string; score: number }[] = [];
      const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"));

      for (const el of links) {
        const text = (el.textContent || "").trim().toLowerCase();
        const href = el.href || "";
        const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();

        if (!href || href.startsWith("javascript:") || href.startsWith("mailto:")) continue;

        let score = 0;
        if (text === "apply" || text === "apply now") score += 5;
        if (text.includes("apply")) score += 2;
        if (ariaLabel.includes("apply")) score += 2;
        if (/boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com|apply\.workable\.com/.test(href))
          score += 4;

        if (score > 0) candidates.push({ href, score });
      }

      candidates.sort((a, b) => b.score - a.score);
      return candidates[0]?.href ?? null;
    })
    .catch(() => null);

  return applyUrl;
}

async function trySubmit(page: Page): Promise<boolean> {
  const submitSelectors = [
    'button[type="submit"]',
    'input[type="submit"]',
    'button:has-text("Submit Application")',
    'button:has-text("Submit")',
    'button:has-text("Apply")',
  ];
  for (const selector of submitSelectors) {
    const btn = page.locator(selector).first();
    if (await btn.count().catch(() => 0)) {
      const clicked = await btn
        .click({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false);
      if (clicked) return true;
    }
  }
  return false;
}

export { closeBrowser } from "./browser";