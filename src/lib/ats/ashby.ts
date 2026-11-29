// Ashby ATS Handler
// Covers many YC/modern startups. Ashby forms are React SPAs with predictable structure.
//
// URL patterns:
//   https://jobs.ashbyhq.com/{company}/{jobId}
//
// Live-tested 2026-11-29 against a real Linear posting: email and resume
// filled correctly, but firstName/lastName/phone/location did not, despite
// the field being present on the page. The label-detection in this handler
// (closest .ashby-application-form-field-entry/[class*='field']) likely
// doesn't match the exact wrapper class Linear's form instance uses — Ashby
// forms can vary in DOM structure per company. Correctly resulted in
// status: "partial" with "Only 2 field(s) filled" rather than silently
// reporting success, so nothing unsafe happened, but this is real,
// confirmed-incomplete coverage worth improving (would need the actual
// failing DOM captured live to fix with confidence rather than guessed at).

import { Page } from "playwright";
import { ATSHandler, ATSResult, ApplicationData } from "./types";

export const ashby: ATSHandler = {
  name: "Ashby",

  async detect(url: string, _page: Page): Promise<boolean> {
    return /ashbyhq\.com/i.test(url);
  },

  async fill(page: Page, data: ApplicationData): Promise<ATSResult> {
    const result: ATSResult = {
      status: "partial",
      platform: "Ashby",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
    };

    // Ashby pages are React SPAs — need to wait for the "Apply" button to appear
    // then click it to reveal the application form
    try {
      // First, look for an "Apply" button on the job description page
      const applyBtn = await page.waitForSelector(
        'button:has-text("Apply"), a:has-text("Apply")',
        { timeout: 10000 }
      );
      if (applyBtn) {
        await applyBtn.click();
        await page.waitForTimeout(2000); // Wait for form to render
      }
    } catch {
      // Maybe the form is already visible (direct apply URL)
    }

    // Wait for form fields to appear
    try {
      await page.waitForSelector(
        'input[type="text"], input[type="email"], input[name], textarea',
        { timeout: 10000 }
      );
    } catch {
      result.status = "failed";
      result.error = "Application form not found within 10s";
      return result;
    }

    await page.waitForTimeout(1000); // Let all fields render

    // ── FILL FIELDS ──
    // Ashby uses label-based forms. Collect all labels and match to data.

    const fieldMappings: [RegExp, string, keyof ApplicationData][] = [
      [/first\s*name/i, "firstName", "firstName"],
      [/last\s*name/i, "lastName", "lastName"],
      [/full\s*name|^name$/i, "fullName", "fullName"],
      [/e-?mail/i, "email", "email"],
      [/phone|mobile|telephone/i, "phone", "phone"],
      [/linkedin/i, "linkedIn", "linkedIn"],
      [/portfolio|website|personal\s*url/i, "portfolio", "portfolio"],
      [/github/i, "github", "github"],
      [/location|city|address/i, "location", "location"],
    ];

    // Try filling by input attributes first (name, placeholder, type)
    const inputs = await page.$$(
      'input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input:not([type])'
    );

    const filledFields = new Set<string>();

    for (const input of inputs) {
      const name = ((await input.getAttribute("name")) || "").toLowerCase();
      const placeholder = ((await input.getAttribute("placeholder")) || "").toLowerCase();
      const type = ((await input.getAttribute("type")) || "").toLowerCase();
      const ariaLabel = ((await input.getAttribute("aria-label")) || "").toLowerCase();
      const combined = `${name} ${placeholder} ${ariaLabel}`;

      // Also check parent label text
      let labelText = "";
      try {
        labelText = await input.evaluate((el) => {
          const label = el.closest("label") ||
            el.closest(".ashby-application-form-field-entry, [class*='field'], [class*='form-group']");
          return (label?.querySelector("label, span, div")?.textContent || "").trim().toLowerCase();
        });
      } catch { /* */ }

      const fullContext = `${combined} ${labelText}`;

      for (const [pattern, fieldName, dataKey] of fieldMappings) {
        if (filledFields.has(fieldName)) continue;

        if (pattern.test(fullContext) || (type === "email" && fieldName === "email") || (type === "tel" && fieldName === "phone")) {
          const value = data[dataKey];
          if (typeof value === "string" && value) {
            try {
              await input.scrollIntoViewIfNeeded().catch(() => {});
              await input.fill(value);
              result.fieldsCompleted.push(fieldName);
              filledFields.add(fieldName);
            } catch {
              result.fieldsFailed.push(fieldName);
            }
            break;
          }
        }
      }
    }

    // ── RESUME UPLOAD ──
    try {
      const fileInputs = await page.$$('input[type="file"]');
      if (fileInputs.length > 0 && data.cvPdfPath) {
        // Use the first file input (usually resume)
        await fileInputs[0].setInputFiles(data.cvPdfPath);
        result.fieldsCompleted.push("resume");
        await page.waitForTimeout(1000);
      } else if (!data.cvPdfPath) {
        result.fieldsFailed.push("resume (no CV path)");
      } else {
        result.fieldsFailed.push("resume (no file input)");
      }
    } catch {
      result.fieldsFailed.push("resume");
    }

    // ── COVER LETTER ──
    if (data.coverLetter) {
      try {
        const textareas = await page.$$("textarea");
        for (const ta of textareas) {
          const name = ((await ta.getAttribute("name")) || "").toLowerCase();
          const placeholder = ((await ta.getAttribute("placeholder")) || "").toLowerCase();
          const combined = `${name} ${placeholder}`;

          if (/cover|letter|additional|message|why/i.test(combined)) {
            await ta.scrollIntoViewIfNeeded().catch(() => {});
            await ta.fill(data.coverLetter);
            result.fieldsCompleted.push("coverLetter");
            break;
          }
        }
      } catch {
        result.fieldsFailed.push("coverLetter");
      }
    }

    // ── DETERMINE STATUS ──
    if (result.fieldsCompleted.length >= 3) {
      result.status = "partial"; // Will become "submitted" after submit
    } else if (result.fieldsCompleted.length === 0) {
      result.status = "failed";
      result.error = "No fields were successfully filled";
    } else {
      result.status = "partial";
      result.error = `Only ${result.fieldsCompleted.length} field(s) filled`;
    }

    return result;
  },
};
