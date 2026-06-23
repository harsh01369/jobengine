// Generic ATS Handler — Fallback for unknown platforms
// Uses heuristic label matching to fill any web form.
// Returns "partial" if 3+ fields filled, "failed" if fewer.

import { Page } from "playwright";
import { ATSHandler, ATSResult, ApplicationData } from "./types";

// Map label text patterns to ApplicationData field keys
const FIELD_MAPPING: [RegExp, keyof ApplicationData][] = [
  [/^first\s*name$/i, "firstName"],
  [/^last\s*name$/i, "lastName"],
  [/^(full\s*)?name$/i, "fullName"],
  [/^e-?mail(\s*address)?$/i, "email"],
  [/^phone(\s*number)?$|^mobile$|^telephone$/i, "phone"],
  [/^location$|^city$|^address$/i, "location"],
  [/linkedin/i, "linkedIn"],
  [/portfolio|personal\s*(website|site|url)/i, "portfolio"],
  [/github/i, "github"],
];

// Labels that indicate a cover letter textarea
const COVER_LETTER_PATTERNS =
  /cover\s*letter|additional\s*info|comments|message|why.*interested|tell.*about/i;

// Labels that indicate resume/CV upload
const RESUME_PATTERNS = /resume|cv|curriculum\s*vitae/i;

export const generic: ATSHandler = {
  name: "Generic",

  async detect(_url: string, _page: Page): Promise<boolean> {
    // Generic is always the last resort — always matches
    return true;
  },

  async fill(page: Page, data: ApplicationData): Promise<ATSResult> {
    const result: ATSResult = {
      status: "failed",
      platform: "Generic",
      fieldsCompleted: [],
      fieldsFailed: [],
      customQuestionsFound: [],
      customQuestionsAnswered: [],
    };

    // Wait for form
    try {
      await page.waitForSelector("form, input, textarea", { timeout: 8000 });
    } catch {
      result.error = "No form elements found on page";
      return result;
    }

    await page.waitForTimeout(1000);

    // ── LABEL-BASED FIELD MATCHING ──

    try {
      // Collect all labels and their associated inputs
      const labelMappings = await page.evaluate(() => {
        const labels = Array.from(document.querySelectorAll("label"));
        const results: {
          labelText: string;
          inputSelector: string;
          inputType: string;
          inputTag: string;
        }[] = [];

        for (const label of labels) {
          const text = (label.textContent || "").trim();
          if (!text || text.length < 2 || text.length > 100) continue;

          // Find associated input via "for" attribute
          const forAttr = label.getAttribute("for");
          let inputEl: HTMLElement | null = null;

          if (forAttr) {
            inputEl = document.getElementById(forAttr);
          }

          // Fallback: look for input inside or next to the label
          if (!inputEl) {
            const parent = label.closest(".field, .form-group, .form-field, .input-group") ||
              label.parentElement;
            if (parent) {
              inputEl =
                parent.querySelector("input:not([type='hidden']):not([type='submit']):not([type='button'])") ||
                parent.querySelector("textarea") ||
                parent.querySelector("select");
            }
          }

          // Fallback: next sibling
          if (!inputEl) {
            const next = label.nextElementSibling;
            if (
              next &&
              (next.tagName === "INPUT" || next.tagName === "TEXTAREA" || next.tagName === "SELECT")
            ) {
              inputEl = next as HTMLElement;
            }
          }

          if (inputEl) {
            const id = inputEl.id;
            const name = inputEl.getAttribute("name") || "";
            const type = inputEl.getAttribute("type") || "";
            const tag = inputEl.tagName.toLowerCase();

            let selector = "";
            if (id) {
              selector = `#${id}`;
            } else if (name) {
              selector = `${tag}[name="${name}"]`;
            }

            if (selector) {
              results.push({
                labelText: text,
                inputSelector: selector,
                inputType: type,
                inputTag: tag,
              });
            }
          }
        }

        return results;
      });

      // Match labels to ApplicationData fields and fill
      const filledFields = new Set<string>();

      for (const mapping of labelMappings) {
        const { labelText, inputSelector, inputType, inputTag } = mapping;

        // Skip file inputs, radio, checkbox, submit, hidden
        if (["file", "radio", "checkbox", "submit", "button", "hidden"].includes(inputType)) {
          continue;
        }

        // Check cover letter
        if (
          COVER_LETTER_PATTERNS.test(labelText) &&
          (inputTag === "textarea" || inputType === "text")
        ) {
          if (data.coverLetter && !filledFields.has("coverLetter")) {
            try {
              await page.fill(inputSelector, data.coverLetter);
              result.fieldsCompleted.push("coverLetter");
              filledFields.add("coverLetter");
            } catch {
              result.fieldsFailed.push("coverLetter");
            }
          }
          continue;
        }

        // Match against field mapping
        for (const [pattern, fieldKey] of FIELD_MAPPING) {
          if (pattern.test(labelText) && !filledFields.has(fieldKey)) {
            const value = data[fieldKey];
            if (typeof value === "string" && value) {
              try {
                const el = await page.$(inputSelector);
                if (el) {
                  await el.scrollIntoViewIfNeeded().catch(() => {});
                  await page.fill(inputSelector, value);
                  result.fieldsCompleted.push(fieldKey);
                  filledFields.add(fieldKey);
                }
              } catch {
                result.fieldsFailed.push(fieldKey);
              }
            }
            break;
          }
        }
      }
    } catch {
      // Label-based matching failed — try fallback strategies
    }

    // ── FALLBACK: PLACEHOLDER / NAME ATTRIBUTE MATCHING ──

    if (result.fieldsCompleted.length < 3) {
      try {
        const inputs = await page.$$(
          'input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input:not([type])'
        );

        for (const input of inputs) {
          const name = ((await input.getAttribute("name")) || "").toLowerCase();
          const placeholder = ((await input.getAttribute("placeholder")) || "").toLowerCase();
          const id = ((await input.getAttribute("id")) || "").toLowerCase();
          const combined = `${name} ${placeholder} ${id}`;

          let fieldKey: keyof ApplicationData | null = null;
          let value = "";

          if (/first.?name/i.test(combined) && !result.fieldsCompleted.includes("firstName")) {
            fieldKey = "firstName";
            value = data.firstName;
          } else if (/last.?name/i.test(combined) && !result.fieldsCompleted.includes("lastName")) {
            fieldKey = "lastName";
            value = data.lastName;
          } else if (
            /^name$|full.?name/i.test(name) &&
            !result.fieldsCompleted.includes("fullName")
          ) {
            fieldKey = "fullName";
            value = data.fullName;
          } else if (/email/i.test(combined) && !result.fieldsCompleted.includes("email")) {
            fieldKey = "email";
            value = data.email;
          } else if (/phone|tel|mobile/i.test(combined) && !result.fieldsCompleted.includes("phone")) {
            fieldKey = "phone";
            value = data.phone;
          } else if (/linkedin/i.test(combined) && !result.fieldsCompleted.includes("linkedIn")) {
            fieldKey = "linkedIn";
            value = data.linkedIn;
          } else if (
            /portfolio|website/i.test(combined) &&
            !result.fieldsCompleted.includes("portfolio")
          ) {
            fieldKey = "portfolio";
            value = data.portfolio;
          } else if (/github/i.test(combined) && !result.fieldsCompleted.includes("github")) {
            fieldKey = "github";
            value = data.github;
          } else if (/location|city/i.test(combined) && !result.fieldsCompleted.includes("location")) {
            fieldKey = "location";
            value = data.location;
          }

          if (fieldKey && value) {
            try {
              await input.scrollIntoViewIfNeeded().catch(() => {});
              await input.fill(value);
              result.fieldsCompleted.push(fieldKey);
            } catch {
              result.fieldsFailed.push(fieldKey);
            }
          }
        }
      } catch {
        // Fallback matching failed
      }
    }

    // ── RESUME UPLOAD ──

    try {
      // Find file inputs that look like resume uploads
      const fileInputs = await page.$$('input[type="file"]');

      for (const fileInput of fileInputs) {
        const name = ((await fileInput.getAttribute("name")) || "").toLowerCase();
        const id = ((await fileInput.getAttribute("id")) || "").toLowerCase();
        const accept = ((await fileInput.getAttribute("accept")) || "").toLowerCase();

        // Check if this is likely a resume field
        const isResume =
          RESUME_PATTERNS.test(name) ||
          RESUME_PATTERNS.test(id) ||
          accept.includes("pdf") ||
          accept.includes("doc");

        // Also check parent/sibling labels
        if (!isResume) {
          const parentText = await fileInput.evaluate((el) => {
            const parent =
              el.closest(".field, .form-group, .upload") || el.parentElement;
            return (parent?.textContent || "").trim().substring(0, 100);
          });

          if (RESUME_PATTERNS.test(parentText)) {
            if (data.cvPdfPath) {
              await fileInput.setInputFiles(data.cvPdfPath);
              result.fieldsCompleted.push("resume");
              break;
            }
          }
        } else if (data.cvPdfPath) {
          await fileInput.setInputFiles(data.cvPdfPath);
          result.fieldsCompleted.push("resume");
          break;
        }
      }

      // If no resume-specific input found, use the first file input
      if (!result.fieldsCompleted.includes("resume") && data.cvPdfPath && fileInputs.length > 0) {
        await fileInputs[0].setInputFiles(data.cvPdfPath);
        result.fieldsCompleted.push("resume");
      }
    } catch {
      result.fieldsFailed.push("resume");
    }

    // ── COVER LETTER (fallback if not matched by label) ──

    if (!result.fieldsCompleted.includes("coverLetter") && data.coverLetter) {
      try {
        const textareas = await page.$$("textarea");
        for (const ta of textareas) {
          const name = ((await ta.getAttribute("name")) || "").toLowerCase();
          const id = ((await ta.getAttribute("id")) || "").toLowerCase();
          const placeholder = ((await ta.getAttribute("placeholder")) || "").toLowerCase();
          const combined = `${name} ${id} ${placeholder}`;

          if (COVER_LETTER_PATTERNS.test(combined)) {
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
      result.status = "partial";
    } else {
      result.status = "failed";
      result.error = `Only ${result.fieldsCompleted.length} field(s) filled — insufficient for submission`;
    }

    return result;
  },
};
