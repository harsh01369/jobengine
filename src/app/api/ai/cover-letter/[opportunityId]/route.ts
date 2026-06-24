// POST /api/ai/cover-letter/[opportunityId]
//
// Generates a cover letter for the given opportunity using the active user
// profile, the user's projects, and Groq. Returns JSON with the letter text
// and metadata about which projects/keywords were used.

import { NextResponse } from "next/server";
import { generateCoverLetter } from "@/lib/ai/cover-letter";
import { checkProfileReadiness } from "@/lib/config/readiness";

export const maxDuration = 60;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ opportunityId: string }> },
) {
  const { opportunityId } = await params;

  // Block when seed placeholders still in place. Cover letters that reference
  // "Example Project" with the placeholder description would be embarrassing.
  const readiness = await checkProfileReadiness();
  if (!readiness.ready) {
    return NextResponse.json(
      {
        error: "Profile not ready for cover letter generation",
        reasons: readiness.reasons,
        next: "Visit /settings to complete your profile and projects first.",
      },
      { status: 412 },
    );
  }

  try {
    const result = await generateCoverLetter(opportunityId);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[ai/cover-letter]", err);

    // User-friendly mapping for the common setup errors. Server-side error log
    // captures the raw exception for debugging.
    if (message.includes("GROQ_API_KEY")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    if (message.includes("Opportunity not found")) {
      return NextResponse.json({ error: message }, { status: 404 });
    }
    if (message.includes("No projects found")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to generate cover letter" }, { status: 500 });
  }
}