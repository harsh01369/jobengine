// Lever ATS Handler
// Lever forms have a clean, consistent structure.
//
// URL patterns:
//   https://jobs.lever.co/company/JOB_ID
//   https://jobs.lever.co/company/JOB_ID/apply

import { Page } from "playwright";
import { ATSHandler, ATSResult, ApplicationData } from "./types";

// Same knowledge base as Greenhouse — shared patterns for custom questions
const COMMON_ANSWERS: Record<string, string> = {
  "legally authorized to work": "Yes",
  "authorized to work": "Yes",
  "eligible to work": "Yes",
  "right to work": "Yes",
  "require sponsorship": "Yes",
  "need sponsorship": "Yes",
  "sponsor now or in the future": "Yes",
  "convicted of a felony": "No",
  "criminal record": "No",
  "background check": "Yes",
  "earliest start date": "Immediately",
  "start date": "Immediately",
  "notice period": "Immediately available",
  "available to start": "Immediately",
  "when can you start": "Immediately",
  "how did you hear": "Online job board",
  "where did you hear": "Online job board",
  "how did you find": "Online job board",
  "willing to relocate": "Yes",
  "open to relocation": "Yes",
  "work on-site": "Yes",
  "work remotely": "Yes",
  "18 years": "Yes",
  "over 18": "Yes",
};

function findAnswer(labelText: string, data: ApplicationData): string | null {
  const lower = labelText.toLowerCase().trim();

  if (/salary|compensation|pay expectation/i.test(lower)) {
    return data.salaryExpectation || "";
  }

  if (/years? of experience|how many years/i.test(lower)) {
    return "3";
  }

  // Skip EEO / demographic questions
  if (/gender|ethnicity|race|veteran|disability|demographic|pronoun/i.test(lower)) {
    return null;
  }

  for (const [pattern, answer] of Object.entries(COMMON_ANSWERS)) {
    if (lower.includes(pattern)) {
      return answer;
    }
  }

  return null;
}

async function safeFill(
  page: Page,
  selector: string,
  value: string,
  fieldName: string,
  result: ATSResult
): Promise<void> {
  try {
    const el = await page.$(selector);
    if (el) {
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await page.fill(selector, value);
      result.fieldsCompleted.push(fieldName);
    } else {
      result.fieldsFailed.push(fieldName);
    }
  } catch {
    result.fieldsFailed.push(fieldName);
  }
}

export const lever: ATSHandler = {
  name: "Lever",

  async detect(url: string, page: Page): Promise<boolean> {
    // URL-based detection
    if (/lever\.co/i.test(url)) return true;

    // DOM-based detection — look for Lever-specific elements
    try {
      const hasLever = await page.evaluate(() => {
        return (
          !!document.querySelector(".posting-page") ||
          !!document.querySelector('[data-qa="posting-name"]') ||
          !!document.querySelector(".lever-jobs-container") ||
          !!document.querySelector('iframe[src*="lever.co"]') ||
          !!document.querySelector('script[src*="lever.co"]')
        );
      });
      return hasLever;
    } catch {
      return false;
    }
  },

  async fill(page: Page, data: ApplicationData): Promise<ATSResult> {
    const result: ATSResult = {
      status: "partial",
      platform: "Lever",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
    };

    // Lever: if we're on the job page, navigate to /apply
    const currentUrl = page.url();
    if (/lever\.co\/.+\/[a-f0-9-]+$/i.test(currentUrl) && !currentUrl.endsWith("/apply")) {
      try {
        // Click "Apply for this job" button or navigate directly
        const applyBtn = await page.$(
          'a[href*="/apply"], a:has-text("Apply"), button:has-text("Apply")'
        );
        if (applyBtn) {
          await applyBtn.click();
          await page.waitForTimeout(2000);
        } else {
          await page.goto(`${currentUrl}/apply`, {
            waitUntil: "domcontentloaded",
            timeout: 15000,
          });
          await page.waitForTimeout(1500);
        }
      } catch {
        // Try direct navigation as fallback
        try {
          await page.goto(`${currentUrl}/apply`, {
            waitUntil: "domcontentloaded",
            timeout: 15000,
          });
          await page.waitForTimeout(1500);
        } catch {
          result.status = "failed";
          result.error = "Could not navigate to application form";
          return result;
        }
      }
    }

    // Wait for form
    try {
      await page.waitForSelector(
        'form, .application-form, [data-qa="application-form"]',
        { timeout: 10000 }
      );
    } catch {
      result.status = "failed";
      result.error = "Application form not found within 10s";
      return result;
    }

    await page.waitForTimeout(1000);

    // ── STANDARD FIELDS ──

    // Full name (Lever uses a single name field)
    await safeFill(page, 'input[name="name"]', data.fullName, "fullName", result);

    // Email
    await safeFill(page, 'input[name="email"]', data.email, "email", result);

    // Phone
    await safeFill(page, 'input[name="phone"]', data.phone, "phone", result);

    // Current company — leave empty or use "Not currently employed"
    try {
      const orgInput = await page.$('input[name="org"]');
      if (orgInput) {
        await orgInput.fill("");
        result.fieldsCompleted.push("org");
      }
    } catch {
      // Optional field — ignore
    }

    // ── URL FIELDS ──

    // LinkedIn
    await safeFill(
      page,
      'input[name="urls[LinkedIn]"]',
      data.linkedIn,
      "linkedIn",
      result
    );

    // Portfolio
    await safeFill(
      page,
      'input[name="urls[Portfolio]"]',
      data.portfolio,
      "portfolio",
      result
    );

    // GitHub (may not exist on all Lever forms)
    try {
      const githubInput = await page.$('input[name="urls[GitHub]"]');
      if (githubInput) {
        await githubInput.fill(data.github);
        result.fieldsCompleted.push("github");
      }
    } catch {
      // Optional
    }

    // Other URL
    try {
      const otherInput = await page.$('input[name="urls[Other]"]');
      if (otherInput && data.portfolio) {
        await otherInput.fill(data.portfolio);
        result.fieldsCompleted.push("otherUrl");
      }
    } catch {
      // Optional
    }

    // ── RESUME UPLOAD ──

    try {
      const resumeInput = await page.$(
        'input[type="file"].resume-upload-input, input[type="file"][name*="resume"], input[type="file"]'
      );
      if (resumeInput && data.cvPdfPath) {
        await resumeInput.setInputFiles(data.cvPdfPath);
        await page.waitForTimeout(1500); // Wait for upload processing

        // Verify upload: look for file name display or upload confirmation
        const pdfFilename = data.cvPdfPath.split(/[/\\]/).pop() || "";
        let uploadVerified = false;
        try {
          const confirmEl = await page.waitForSelector(
            [
              ".filename",
              ".file-name",
              "[data-filename]",
              ".resume-filename",
              `text="${pdfFilename}"`,
            ].join(", "),
            { timeout: 3000 }
          );
          if (confirmEl) uploadVerified = true;
        } catch {
          // No confirmation element found
        }

        if (uploadVerified) {
          result.fieldsCompleted.push("resume");
        } else {
          result.fieldsCompleted.push("resume (unverified)");
        }
      } else if (!data.cvPdfPath) {
        result.fieldsFailed.push("resume (no CV path provided)");
      } else {
        result.fieldsFailed.push("resume (no file input found)");
      }
    } catch (err) {
      result.fieldsFailed.push(
        `resume (${err instanceof Error ? err.message : String(err)})`
      );
    }

    // ── COVER LETTER / ADDITIONAL INFO ──

    try {
      const commentsTextarea = await page.$(
        'textarea[name="comments"], textarea[name="additionalInformation"], textarea.additional-info'
      );
      if (commentsTextarea && data.coverLetter) {
        await commentsTextarea.scrollIntoViewIfNeeded().catch(() => {});
        await commentsTextarea.fill(data.coverLetter);
        result.fieldsCompleted.push("coverLetter");
      } else {
        // Try finding by label
        const coverLetterField = await page.evaluate(() => {
          const labels = Array.from(document.querySelectorAll("label"));
          for (const label of labels) {
            const text = (label.textContent || "").toLowerCase();
            if (
              text.includes("cover letter") ||
              text.includes("additional") ||
              text.includes("comments")
            ) {
              const forAttr = label.getAttribute("for");
              if (forAttr) return forAttr;
              const parent = label.closest(".application-question") || label.parentElement;
              if (parent) {
                const ta = parent.querySelector("textarea");
                if (ta) return ta.id || ta.getAttribute("name") || "";
              }
            }
          }
          return null;
        });

        if (coverLetterField && data.coverLetter) {
          const selector = coverLetterField.startsWith("#")
            ? coverLetterField
            : `#${coverLetterField}, textarea[name="${coverLetterField}"]`;
          try {
            await page.fill(selector, data.coverLetter);
            result.fieldsCompleted.push("coverLetter");
          } catch {
            result.fieldsFailed.push("coverLetter");
          }
        } else {
          result.fieldsFailed.push("coverLetter (field not found)");
        }
      }
    } catch {
      result.fieldsFailed.push("coverLetter");
    }

    // ── CUSTOM QUESTIONS ──

    let hasRequiredUnanswered = false;

    try {
      const questionContainers = await page.$$(
        ".application-question, .custom-question, .additional-fields .field"
      );

      for (const container of questionContainers) {
        try {
          const labelEl = await container.$("label, .question-label, legend, div.text");
          if (!labelEl) continue;

          const labelText = await labelEl.textContent();
          if (!labelText || labelText.trim().length < 3) continue;

          const questionText = labelText.trim();

          // Skip fields we've already filled
          if (/^(full name|name|email|phone|resume|current company)$/i.test(questionText)) {
            continue;
          }

          result.customQuestionsFound.push(questionText);

          const answer = findAnswer(questionText, data);
          if (answer === null) {
            // Check if this unanswered question is required
            const isRequired = await container.evaluate((el) => {
              const label = el.querySelector("label, .question-label, legend");
              if (label && (label.textContent || "").includes("*")) return true;
              const inputs = el.querySelectorAll("input, select, textarea");
              for (const input of inputs) {
                if (
                  input.hasAttribute("required") ||
                  input.getAttribute("aria-required") === "true"
                ) return true;
              }
              if (el.classList.contains("required")) return true;
              return false;
            });

            if (isRequired) {
              hasRequiredUnanswered = true;
            }

            result.fieldsFailed.push(`custom:${questionText}`);
            continue;
          }

          // Determine input type
          const selectEl = await container.$("select");
          const radioEls = await container.$$('input[type="radio"]');
          const checkboxEls = await container.$$('input[type="checkbox"]');
          const textareaEl = await container.$("textarea");
          const textInput = await container.$(
            'input[type="text"], input[type="number"], input[type="url"]'
          );

          let answered = false;

          if (selectEl && answer) {
            const selectName = await selectEl.getAttribute("name");
            const selector = selectName ? `select[name="${selectName}"]` : "select";
            try {
              const options = await page.$$eval(`${selector} option`, (opts) =>
                opts.map((o) => ({
                  value: o.getAttribute("value") || "",
                  text: (o.textContent || "").trim().toLowerCase(),
                }))
              );

              const desired = answer.toLowerCase();
              const match =
                options.find((o) => o.text === desired) ||
                options.find((o) => o.text.includes(desired) || desired.includes(o.text));

              if (match) {
                await page.selectOption(selector, match.value);
                answered = true;
              }
            } catch {
              // Select fill failed
            }
          } else if (radioEls.length > 0 && answer) {
            for (const radio of radioEls) {
              const radioId = await radio.getAttribute("id");
              const radioValue = ((await radio.getAttribute("value")) || "").toLowerCase();
              let radioLabel = "";

              if (radioId) {
                radioLabel = await page
                  .$eval(`label[for="${radioId}"]`, (el) =>
                    (el.textContent || "").trim().toLowerCase()
                  )
                  .catch(() => "");
              }

              const desired = answer.toLowerCase();
              if (
                radioLabel === desired ||
                radioValue === desired ||
                radioLabel.includes(desired)
              ) {
                await radio.click();
                answered = true;
                break;
              }
            }
          } else if (checkboxEls.length > 0 && answer.toLowerCase() === "yes") {
            if (checkboxEls.length === 1) {
              const isChecked = await checkboxEls[0].isChecked();
              if (!isChecked) await checkboxEls[0].click();
              answered = true;
            }
          } else if (textareaEl && answer) {
            await textareaEl.scrollIntoViewIfNeeded().catch(() => {});
            await textareaEl.fill(answer);
            answered = true;
          } else if (textInput && answer) {
            await textInput.scrollIntoViewIfNeeded().catch(() => {});
            await textInput.fill(answer);
            answered = true;
          }

          if (answered) {
            result.customQuestionsAnswered.push(questionText);
            result.fieldsCompleted.push(`custom:${questionText}`);
          } else if (answer !== "") {
            result.fieldsFailed.push(`custom:${questionText}`);
          }
        } catch {
          // Individual question failure — continue
        }
      }
    } catch {
      // Custom questions section failed — non-fatal
    }

    // ── DETERMINE STATUS ──

    if (hasRequiredUnanswered) {
      result.status = "blocked";
      result.error = "Required custom question(s) could not be answered";
    } else if (result.fieldsCompleted.length === 0) {
      result.status = "failed";
      result.error = "No fields were successfully filled";
    } else if (
      result.fieldsCompleted.includes("fullName") &&
      result.fieldsCompleted.includes("email") &&
      (result.fieldsCompleted.includes("resume") || result.fieldsCompleted.includes("resume (unverified)"))
    ) {
      result.status = "partial";
    } else {
      result.status = "partial";
    }

    return result;
  },
};
