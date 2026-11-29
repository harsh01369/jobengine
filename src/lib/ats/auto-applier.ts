// Top-level orchestration of an automated application.
//
// Inputs: an Opportunity ID + options (autoSubmit, generateCoverLetter)
// Outputs: an Application DB row with the ATS result, the cover letter
//          text, and the path of the tailored CV used.
//
// Flow:
//   1. Load opportunity from DB
//   2. Render tailored CV to PDF, write to temp file
//   3. Generate cover letter (if requested + Groq key available)
//   4. Build ApplicationData
//   5. Call ATS orchestrator (Playwright)
//   6. Persist Application record with results
//   7. Clean up temp CV file

import { mkdir, unlink, writeFile } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import { randomBytes } from "crypto";

import { prisma, withRetry } from "@/lib/db";
import { renderCVToPDF, tailorCV } from "@/lib/cv/cv-generator";
import { loadCVSourceData, loadCVTemplate } from "@/lib/cv/loader";
import { analyzeJD } from "@/lib/cv/keyword-extractor";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { generateCoverLetter } from "@/lib/ai/cover-letter";

import { applyToOpportunity } from "./index";
import { buildApplicationData } from "./applicant-loader";
import type { ATSResult } from "./types";
import { serializeJson } from "@/lib/sql-arrays";

export interface AutoApplyOptions {
  autoSubmit?: boolean;
  generateCoverLetter?: boolean;
}

export interface AutoApplyOutcome {
  applicationId: string;
  ats: ATSResult;
  coverLetter: string;
  cvPdfPath: string;
}

export async function autoApplyToOpportunity(
  opportunityId: string,
  opts: AutoApplyOptions = {},
): Promise<AutoApplyOutcome> {
  const opportunity = await prisma.opportunity.findUnique({
    where: { id: opportunityId },
  });
  if (!opportunity) {
    throw new Error(`Opportunity ${opportunityId} not found`);
  }

  // 1. Render tailored CV ---------------------------------------------------
  const [config, cvSource, template] = await Promise.all([
    getActiveScoringConfig(),
    loadCVSourceData(),
    loadCVTemplate(),
  ]);
  const analysis = opportunity.description ? analyzeJD(opportunity.description, config) : null;
  const tailored = analysis ? tailorCV(cvSource, analysis) : cvSource;
  const pdfBytes = await renderCVToPDF(tailored, template);

  // 2. Write to temp file (handlers upload from disk) -----------------------
  const tempDir = join(tmpdir(), "jobengine-cv");
  await mkdir(tempDir, { recursive: true });
  const cvPdfPath = join(tempDir, `cv-${randomBytes(6).toString("hex")}.pdf`);
  await writeFile(cvPdfPath, pdfBytes);

  let coverLetter = "";
  let outcome: AutoApplyOutcome | null = null;

  try {
    // 3. Cover letter (best-effort) ----------------------------------------
    if (opts.generateCoverLetter !== false) {
      try {
        const cl = await generateCoverLetter(opportunityId);
        coverLetter = cl.text;
      } catch (err) {
        console.warn("[auto-apply] cover letter generation skipped:", err instanceof Error ? err.message : err);
      }
    }

    // 4. Build ApplicationData ---------------------------------------------
    const applicationData = await buildApplicationData({
      jobTitle: opportunity.title,
      company: opportunity.company,
      coverLetter,
      cvPdfPath,
    });

    // 5. Run ATS handler ----------------------------------------------------
    const ats = await applyToOpportunity(opportunity.url, applicationData, {
      autoSubmit: opts.autoSubmit ?? false,
    });

    // 6. Persist Application row -------------------------------------------
    const application = await withRetry(() =>
      prisma.application.create({
        data: {
          opportunityId,
          method: ats.platform,
          status: ats.status,
          cvVersion: cvPdfPath,
          coverLetterUsed: coverLetter,
          autoApplyResult: serializeJson(ats),
        },
      }),
    );

    // Move the opportunity into APPLIED status on success
    if (ats.status === "submitted" || ats.status === "partial") {
      await prisma.opportunity
        .update({ where: { id: opportunityId }, data: { status: "APPLIED" } })
        .catch((err) => console.warn("[auto-apply] status update failed:", err));
    }

    outcome = {
      applicationId: application.id,
      ats,
      coverLetter,
      cvPdfPath,
    };
    return outcome;
  } finally {
    // 7. Cleanup: only remove temp CV after the function returns or throws.
    // We delete on the next tick so the file is still present while the ATS
    // handler is reading it.
    setTimeout(() => {
      unlink(cvPdfPath).catch(() => undefined);
    }, 5_000);
  }
}