// POST /api/application/auto-apply/[opportunityId]
//
// Body (optional): { autoSubmit?: boolean, generateCoverLetter?: boolean }
//
// Default behaviour fills the form but does NOT submit. The user reviews the
// browser window, clicks submit themselves. To enable hands-off submission,
// pass { "autoSubmit": true } in the request body — but only after you've
// verified the form filling works correctly on your target ATSs.

import { NextResponse } from "next/server";
import { z } from "zod";
import { autoApplyToOpportunity } from "@/lib/ats/auto-applier";
import { checkProfileReadiness } from "@/lib/config/readiness";

export const maxDuration = 300;

const optionsSchema = z.object({
  autoSubmit: z.boolean().optional(),
  generateCoverLetter: z.boolean().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ opportunityId: string }> },
) {
  const { opportunityId } = await params;

  let options;
  try {
    const body = await req.json().catch(() => ({}));
    options = optionsSchema.parse(body);
  } catch {
    return NextResponse.json(
      {
        error:
          "Invalid options. Body should be { autoSubmit?: boolean, generateCoverLetter?: boolean } or empty.",
      },
      { status: 400 },
    );
  }

  // Block auto-apply when the profile is still seed defaults — the user
  // would otherwise submit "First Last <user@example.com>" to a real company.
  const readiness = await checkProfileReadiness();
  if (!readiness.ready) {
    return NextResponse.json(
      {
        error: "Profile not ready for auto-apply",
        reasons: readiness.reasons,
        next: "Visit /settings to complete your profile before applying.",
      },
      { status: 412 },
    );
  }

  try {
    const outcome = await autoApplyToOpportunity(opportunityId, options);
    return NextResponse.json({
      applicationId: outcome.applicationId,
      status: outcome.ats.status,
      platform: outcome.ats.platform,
      fieldsCompleted: outcome.ats.fieldsCompleted,
      fieldsFailed: outcome.ats.fieldsFailed,
      customQuestionsFound: outcome.ats.customQuestionsFound,
      customQuestionsAnswered: outcome.ats.customQuestionsAnswered,
      coverLetterPreview: outcome.coverLetter ? outcome.coverLetter.slice(0, 200) + "..." : "",
      error: outcome.ats.error,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[application/auto-apply]", err);
    if (message.includes("not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    return NextResponse.json({ error: "Auto-apply failed" }, { status: 500 });
  }
}