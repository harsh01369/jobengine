// Greenhouse ATS Handler
// Covers ~40% of tech job applications. Greenhouse forms have predictable structure.
//
// URL patterns:
//   https://boards.greenhouse.io/company/jobs/12345
//   https://boards.greenhouse.io/embed/job_app?token=TOKEN
//   https://job-boards.greenhouse.io/company/jobs/12345
//
// Live-tested 2026-11-29: works correctly against the direct
// boards.greenhouse.io format (filled firstName/lastName/email/phone,
// uploaded a resume, correctly stopped and reported "blocked" rather than
// guessing on required EEO/demographic custom questions it has no safe
// default for). Does NOT work against a company's own branded careers page
// that embeds Greenhouse via an iframe (e.g. careers.airbnb.com) — the form
// lives inside the iframe and this handler only looks in the main document.
// Checked the real discovered dataset: roughly 70% of greenhouse-boards
// URLs are this iframe-embedded custom-domain style, not the direct board
// format, so this is a meaningful coverage gap, not an edge case. Following
// iframes would need detecting one containing a Greenhouse form and
// switching to page.frameLocator(...) for all fill operations within it.

import { Page } from "playwright";
import { ATSHandler, ATSResult, ApplicationData } from "./types";

// Knowledge base for answering common custom questions
const COMMON_ANSWERS: Record<string, string> = {
  // Work authorization
  "legally authorized to work": "Yes",
  "authorized to work": "Yes",
  "eligible to work": "Yes",
  "right to work": "Yes",
  "work permit": "Yes",
  "work visa": "Yes",
  // Sponsorship
  "require sponsorship": "Yes",
  "need sponsorship": "Yes",
  "require visa sponsorship": "Yes",
  "immigration sponsorship": "Yes",
  "sponsor now or in the future": "Yes",
  // Criminal record
  "convicted of a felony": "No",
  "criminal record": "No",
  "criminal conviction": "No",
  "background check": "Yes",
  // Non-compete / NDA
  "non-compete": "No",
  "non-disclosure": "Yes",
  "nda": "Yes",
  // Start date / availability
  "earliest start date": "Immediately",
  "start date": "Immediately",
  "notice period": "Immediately available",
  "available to start": "Immediately",
  "when can you start": "Immediately",
  // Referral
  "how did you hear": "Online job board",
  "where did you hear": "Online job board",
  "how did you find": "Online job board",
  "referred by": "",
  // Location / relocation
  "willing to relocate": "Yes",
  "open to relocation": "Yes",
  "comfortable commuting": "Yes",
  "work on-site": "Yes",
  "work remotely": "Yes",
  "hybrid": "Yes",
  // Misc
  "18 years": "Yes",
  "over 18": "Yes",
  "age requirement": "Yes",
  "drug test": "Yes",
  "agree to terms": "Yes",
};

// Match a question label against known answer patterns
function findAnswer(
  labelText: string,
  data: ApplicationData
): string | null {
  const lower = labelText.toLowerCase().trim();

  // Salary expectation — use from data if available
  if (/salary|compensation|pay expectation|desired pay|expected pay/i.test(lower)) {
    return data.salaryExpectation || "";
  }

  // Years of experience — extract tech name, answer generically
  if (/years? of experience|how many years/i.test(lower)) {
    return "3";
  }

  // Gender / ethnicity / veteran / disability — these are voluntary EEO fields, decline
  if (/gender|ethnicity|race|veteran|disability|demographic|pronoun/i.test(lower)) {
    return null; // Don't answer EEO questions automatically
  }

  // Check against known patterns
  for (const [pattern, answer] of Object.entries(COMMON_ANSWERS)) {
    if (lower.includes(pattern)) {
      return answer;
    }
  }

  return null;
}

// Try to select a matching option in a <select> dropdown
async function trySelectOption(
  page: Page,
  selector: string,
  desiredValue: string
): Promise<boolean> {
  try {
    const options = await page.$$eval(`${selector} option`, (opts) =>
      opts.map((o) => ({
        value: o.getAttribute("value") || "",
        text: (o.textContent || "").trim().toLowerCase(),
      }))
    );

    const desired = desiredValue.toLowerCase();

    // Exact text match
    const exact = options.find((o) => o.text === desired);
    if (exact) {
      await page.selectOption(selector, exact.value);
      return true;
    }

    // Partial text match
    const partial = options.find((o) => o.text.includes(desired) || desired.includes(o.text));
    if (partial) {
      await page.selectOption(selector, partial.value);
      return true;
    }

    // For yes/no — match "yes" or "no" options
    if (desired === "yes" || desired === "no") {
      const match = options.find((o) => o.text === desired);
      if (match) {
        await page.selectOption(selector, match.value);
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

// Try to select a radio button matching a value
async function trySelectRadio(
  page: Page,
  container: string,
  desiredValue: string
): Promise<boolean> {
  try {
    const desired = desiredValue.toLowerCase();
    const radios = await page.$$(`${container} input[type="radio"]`);

    for (const radio of radios) {
      // Check the radio's associated label text
      const id = await radio.getAttribute("id");
      let labelText = "";

      if (id) {
        labelText = await page
          .$eval(`label[for="${id}"]`, (el) => (el.textContent || "").trim().toLowerCase())
          .catch(() => "");
      }

      // Also check value attribute
      const value = ((await radio.getAttribute("value")) || "").toLowerCase();

      if (labelText === desired || value === desired || labelText.includes(desired)) {
        await radio.click();
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

async function fillField(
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

/**
 * Try multiple selectors for a field — Greenhouse uses different ID patterns
 * across classic, modern, and embedded form versions.
 */
async function fillFieldMultiSelector(
  page: Page,
  selectors: string[],
  value: string,
  fieldName: string,
  result: ATSResult
): Promise<boolean> {
  for (const selector of selectors) {
    try {
      const el = await page.$(selector);
      if (el) {
        const isVisible = await el.isVisible().catch(() => false);
        if (!isVisible) continue;
        await el.scrollIntoViewIfNeeded().catch(() => {});
        await page.fill(selector, value);
        result.fieldsCompleted.push(fieldName);
        return true;
      }
    } catch {
      // Try next selector
    }
  }

  // Fallback: try label-based matching
  try {
    const labelPatterns: Record<string, string[]> = {
      firstName: ["first name", "given name"],
      lastName: ["last name", "family name", "surname"],
      email: ["email", "e-mail"],
      phone: ["phone", "telephone", "mobile"],
    };

    const patterns = labelPatterns[fieldName];
    if (patterns) {
      const labels = await page.$$("label");
      for (const label of labels) {
        const text = ((await label.textContent()) || "").trim().toLowerCase();
        if (patterns.some(p => text.includes(p))) {
          const forAttr = await label.getAttribute("for");
          if (forAttr) {
            const input = await page.$(`#${forAttr}`);
            if (input) {
              await input.scrollIntoViewIfNeeded().catch(() => {});
              await input.fill(value);
              result.fieldsCompleted.push(fieldName);
              return true;
            }
          }
        }
      }
    }
  } catch {
    // Label fallback failed
  }

  result.fieldsFailed.push(fieldName);
  return false;
}

export const greenhouse: ATSHandler = {
  name: "Greenhouse",

  async detect(url: string, page: Page): Promise<boolean> {
    // URL-based detection — must be a Greenhouse domain
    if (/greenhouse\.io/i.test(url)) return true;

    // DOM-based detection (embedded Greenhouse forms) — be precise
    try {
      const hasGreenhouse = await page.evaluate(() => {
        // Look for Greenhouse-specific elements, not just the word "greenhouse"
        return (
          !!document.querySelector("#application_form") ||
          !!document.querySelector('[data-source="greenhouse"]') ||
          !!document.querySelector('iframe[src*="greenhouse"]') ||
          !!document.querySelector('iframe[src*="grnh.se"]') ||
          !!document.querySelector('iframe#grnhse_iframe') ||
          !!document.querySelector('script[src*="greenhouse"]') ||
          !!document.querySelector('[id*="grnhse"]') ||
          // Check for Greenhouse meta tag
          !!document.querySelector('meta[content*="boards.greenhouse.io"]')
        );
      });
      return hasGreenhouse;
    } catch {
      return false;
    }
  },

  async fill(page: Page, data: ApplicationData): Promise<ATSResult> {
    const result: ATSResult = {
      status: "partial",
      platform: "Greenhouse",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
    };

    // Greenhouse job pages show the description first — need to click "Apply" to reveal form
    // Try clicking apply button if we're on a job description page
    let formPage: Page = page;
    try {
      // First check if form is already visible
      const formExists = await page.$("form, #application_form, #application");
      if (!formExists) {
        // Look for "Apply" / "Apply Now" button on Greenhouse job posting page
        const applyBtn = await page.$(
          'a:has-text("Apply"), button:has-text("Apply"), a.job-board-apply-btn, ' +
          'a[href*="/apply"], .btn-apply, [data-action="apply"]'
        );
        if (applyBtn) {
          console.log("  Greenhouse: clicking Apply button to reveal form");
          // Check if it's a link to /apply page
          const href = await applyBtn.getAttribute("href");
          if (href && (href.includes("/apply") || href.includes("#app"))) {
            await page.goto(new URL(href, page.url()).toString(), {
              waitUntil: "domcontentloaded",
              timeout: 15000,
            });
          } else {
            await applyBtn.click();
          }
          await page.waitForTimeout(2000);
        }
      }
    } catch {
      // Apply button click failed — continue and try to find form anyway
    }

    // Check for Greenhouse iframe embed
    try {
      const ghIframe = await page.$('iframe[src*="greenhouse"], iframe[src*="grnh.se"], iframe#grnhse_iframe');
      if (ghIframe) {
        const frame = await ghIframe.contentFrame();
        if (frame) {
          formPage = frame as unknown as Page;
          console.log("  Greenhouse: found embedded iframe, switching context");
        }
      }

      await formPage.waitForSelector("form, #application_form, #application", { timeout: 10000 });
    } catch {
      result.status = "failed";
      result.error = "Application form not found within 10s";
      return result;
    }

    // Allow extra time for JS-rendered fields
    await formPage.waitForTimeout(1500);

    // ── STANDARD FIELDS ──
    // Greenhouse uses various ID patterns depending on version:
    //   Classic: #first_name, #last_name, #email, #phone
    //   Modern: #firstName, #lastName, input[name*="first_name"], etc.
    //   Embedded: input[autocomplete="given-name"], etc.

    await fillFieldMultiSelector(formPage, [
      "#first_name", "#firstName", 'input[name="first_name"]',
      'input[name*="first_name"]', 'input[autocomplete="given-name"]',
    ], data.firstName, "firstName", result);

    await fillFieldMultiSelector(formPage, [
      "#last_name", "#lastName", 'input[name="last_name"]',
      'input[name*="last_name"]', 'input[autocomplete="family-name"]',
    ], data.lastName, "lastName", result);

    await fillFieldMultiSelector(formPage, [
      "#email", 'input[name="email"]', 'input[type="email"]',
      'input[name*="email"]', 'input[autocomplete="email"]',
    ], data.email, "email", result);

    await fillFieldMultiSelector(formPage, [
      "#phone", 'input[name="phone"]', 'input[type="tel"]',
      'input[name*="phone"]', 'input[autocomplete="tel"]',
    ], data.phone, "phone", result);

    // Location — Greenhouse uses an autocomplete input
    try {
      const locationInput = await formPage.$(
        "#job_application_location, #location, input[name*='location'], input[autocomplete='address-level2']"
      );
      if (locationInput) {
        await locationInput.scrollIntoViewIfNeeded().catch(() => {});
        await locationInput.fill(data.location);
        await formPage.waitForTimeout(800);
        try {
          const autocompleteOption = await formPage.$(
            ".autocomplete-results li, .pac-item, .location-autocomplete-results li, ul[role='listbox'] li"
          );
          if (autocompleteOption) {
            await autocompleteOption.click();
          } else {
            await locationInput.press("Enter");
          }
        } catch {
          // Location typed but autocomplete not triggered — acceptable
        }
        result.fieldsCompleted.push("location");
      } else {
        result.fieldsFailed.push("location");
      }
    } catch {
      result.fieldsFailed.push("location");
    }

    // ── RESUME / CV UPLOAD ──

    try {
      // Greenhouse file inputs: look for resume-specific upload, then any file input
      const resumeInput = await formPage.$(
        'input[type="file"][name*="resume"], input[type="file"][name*="cv"], input[type="file"][id*="resume"], input[type="file"][id*="cv"]'
      );
      const genericFileInput = resumeInput || (await formPage.$('input[type="file"]'));

      if (genericFileInput && data.cvPdfPath) {
        await genericFileInput.setInputFiles(data.cvPdfPath);
        await formPage.waitForTimeout(1000); // Wait for upload processing

        // Verify upload: look for file name display or upload confirmation
        const pdfFilename = data.cvPdfPath.split(/[/\\]/).pop() || "";
        let uploadVerified = false;
        try {
          const confirmEl = await formPage.waitForSelector(
            [
              ".filename",
              ".file-name",
              "[data-filename]",
              `.attachment-filename`,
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

    // ── COVER LETTER ──

    try {
      // Greenhouse cover letter: could be a textarea or a second file upload
      // First try textarea approach
      const coverLetterTextarea = await formPage.$(
        'textarea[name*="cover_letter"], textarea[id*="cover_letter"]'
      );

      if (coverLetterTextarea && data.coverLetter) {
        await coverLetterTextarea.scrollIntoViewIfNeeded().catch(() => {});
        await coverLetterTextarea.fill(data.coverLetter);
        result.fieldsCompleted.push("coverLetter");
      } else {
        // Try finding it by label text
        const coverLetterByLabel = await formPage.evaluate(() => {
          const labels = Array.from(document.querySelectorAll("label"));
          for (const label of labels) {
            const text = (label.textContent || "").toLowerCase();
            if (text.includes("cover letter") || text.includes("cover_letter")) {
              const forAttr = label.getAttribute("for");
              if (forAttr) {
                const input = document.getElementById(forAttr);
                if (input) {
                  return {
                    id: forAttr,
                    tagName: input.tagName.toLowerCase(),
                    type: input.getAttribute("type") || "",
                  };
                }
              }
              // Check sibling/child inputs
              const parent = label.closest(".field") || label.parentElement;
              if (parent) {
                const textarea = parent.querySelector("textarea");
                if (textarea) return { id: textarea.id || "", tagName: "textarea", type: "" };
                const fileInput = parent.querySelector('input[type="file"]');
                if (fileInput)
                  return { id: fileInput.id || "", tagName: "input", type: "file" };
              }
            }
          }
          return null;
        });

        if (coverLetterByLabel) {
          if (coverLetterByLabel.tagName === "textarea") {
            const selector = coverLetterByLabel.id
              ? `#${coverLetterByLabel.id}`
              : 'textarea[name*="cover"]';
            await formPage.fill(selector, data.coverLetter);
            result.fieldsCompleted.push("coverLetter");
          } else if (coverLetterByLabel.type === "file" && data.cvPdfPath) {
            // Cover letter as file upload — skip if we don't have a separate cover letter file
            result.fieldsFailed.push("coverLetter (file upload required)");
          }
        } else {
          result.fieldsFailed.push("coverLetter (field not found)");
        }
      }
    } catch {
      result.fieldsFailed.push("coverLetter");
    }

    // ── ADDITIONAL URL FIELDS (LinkedIn, Portfolio, GitHub) ──

    // Greenhouse often has "Additional Information" section with URL fields
    // These use inputs with name containing "url" or specific labels
    try {
      const urlFields = await formPage.evaluate(() => {
        const results: { label: string; inputId: string; inputSelector: string }[] = [];
        const labels = Array.from(document.querySelectorAll("label"));

        for (const label of labels) {
          const text = (label.textContent || "").trim().toLowerCase();
          if (
            text.includes("linkedin") ||
            text.includes("portfolio") ||
            text.includes("website") ||
            text.includes("github") ||
            text.includes("personal url") ||
            text.includes("url")
          ) {
            const forAttr = label.getAttribute("for");
            if (forAttr) {
              results.push({
                label: text,
                inputId: forAttr,
                inputSelector: `#${forAttr}`,
              });
            } else {
              // Find nearest input
              const parent = label.closest(".field") || label.parentElement;
              if (parent) {
                const input = parent.querySelector("input");
                if (input) {
                  const id = input.id || "";
                  const name = input.getAttribute("name") || "";
                  results.push({
                    label: text,
                    inputId: id,
                    inputSelector: id ? `#${id}` : `input[name="${name}"]`,
                  });
                }
              }
            }
          }
        }

        return results;
      });

      for (const field of urlFields) {
        let value = "";
        const label = field.label;

        if (label.includes("linkedin")) {
          value = data.linkedIn;
        } else if (label.includes("github")) {
          value = data.github;
        } else if (
          label.includes("portfolio") ||
          label.includes("website") ||
          label.includes("personal")
        ) {
          value = data.portfolio;
        }

        if (value && field.inputSelector) {
          try {
            await formPage.fill(field.inputSelector, value);
            result.fieldsCompleted.push(`url:${label}`);
          } catch {
            result.fieldsFailed.push(`url:${label}`);
          }
        }
      }
    } catch {
      // URL fields are optional — don't block on failure
    }

    // ── CUSTOM QUESTIONS ──

    let hasRequiredUnanswered = false;

    try {
      // Greenhouse custom questions are in containers with class "field" or specific ID patterns
      // They use: job_application_answers_attributes_N_text_value (text)
      //           job_application_answers_attributes_N_answer_selected_value (select)
      //           Various radio/checkbox patterns

      const questionContainers = await formPage.$$(
        '.field, .custom-question, [id*="custom_question"], [class*="question"], [data-field]'
      );

      for (const container of questionContainers) {
        try {
          // Get the label/question text from this container
          const labelEl = await container.$("label, .field-label, legend, h3, h4");
          if (!labelEl) continue;

          const labelText = await labelEl.textContent();
          if (!labelText || labelText.trim().length < 3) continue;

          const questionText = labelText.trim();

          // Skip standard fields we've already handled
          if (
            /^(first name|last name|email|phone|resume|location)$/i.test(questionText)
          ) {
            continue;
          }

          result.customQuestionsFound.push(questionText);

          const answer = findAnswer(questionText, data);
          if (answer === null) {
            // Check if this unanswered question is required
            const isRequired = await container.evaluate((el) => {
              // Check for asterisk in label text
              const label = el.querySelector("label, .field-label, legend");
              if (label && (label.textContent || "").includes("*")) return true;
              // Check for required attribute on inputs
              const inputs = el.querySelectorAll("input, select, textarea");
              for (const input of inputs) {
                if (
                  input.hasAttribute("required") ||
                  input.getAttribute("aria-required") === "true"
                ) return true;
              }
              // Check for required class on container
              if (el.classList.contains("required")) return true;
              return false;
            });

            if (isRequired) {
              hasRequiredUnanswered = true;
            }

            // Unknown question — don't answer, track as failed
            result.fieldsFailed.push(`custom:${questionText}`);
            continue;
          }

          // Determine input type and fill accordingly
          const selectEl = await container.$("select");
          const radioEls = await container.$$('input[type="radio"]');
          const checkboxEls = await container.$$('input[type="checkbox"]');
          const textareaEl = await container.$("textarea");
          const textInput = await container.$(
            'input[type="text"], input[type="number"], input[type="url"], input[type="email"], input:not([type])'
          );

          let answered = false;

          if (selectEl && answer) {
            // Dropdown select
            const selectId = await selectEl.getAttribute("id");
            const selectName = await selectEl.getAttribute("name");
            const selector = selectId
              ? `#${selectId}`
              : selectName
                ? `select[name="${selectName}"]`
                : "select";
            answered = await trySelectOption(formPage, selector, answer);
          } else if (radioEls.length > 0 && answer) {
            // Radio buttons
            // Try matching radio by label text or value
            for (const radio of radioEls) {
              const radioId = await radio.getAttribute("id");
              const radioValue = ((await radio.getAttribute("value")) || "").toLowerCase();
              let radioLabel = "";

              if (radioId) {
                radioLabel = await formPage
                  .$eval(`label[for="${radioId}"]`, (el) =>
                    (el.textContent || "").trim().toLowerCase()
                  )
                  .catch(() => "");
              }

              const desired = answer.toLowerCase();
              if (radioLabel === desired || radioValue === desired || radioLabel.includes(desired)) {
                await radio.click();
                answered = true;
                break;
              }
            }
          } else if (checkboxEls.length > 0 && answer.toLowerCase() === "yes") {
            // Checkbox — check if it's a single agreement checkbox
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
            // Had an answer but couldn't fill the field
            result.fieldsFailed.push(`custom:${questionText}`);
          }
        } catch {
          // Individual question failure — continue to next
        }
      }
    } catch {
      // Custom questions section failed entirely — non-fatal
    }

    // ── DETERMINE STATUS ──

    if (hasRequiredUnanswered) {
      result.status = "blocked";
      result.error = "Required custom question(s) could not be answered";
    } else if (result.fieldsCompleted.length === 0) {
      result.status = "failed";
      result.error = "No fields were successfully filled";
    } else if (
      result.fieldsCompleted.includes("firstName") &&
      result.fieldsCompleted.includes("email") &&
      (result.fieldsCompleted.includes("resume") || result.fieldsCompleted.includes("resume (unverified)"))
    ) {
      // Core fields filled — good enough for submission
      result.status = "partial"; // Will become "submitted" after actual submit
    } else {
      result.status = "partial";
    }

    return result;
  },
};
