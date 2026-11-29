// GET /api/cv/download/[opportunityId]?tailored=1
//
// Returns a PDF CV. When ?tailored=1 is passed (the default), the experience
// bullets and projects are reordered by JD keyword relevance. When ?tailored=0
// is passed, the CV is rendered in its default order.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { renderCVToPDF, tailorCV } from "@/lib/cv/cv-generator";
import { loadCVSourceData, loadCVTemplate } from "@/lib/cv/loader";
import { analyzeJD } from "@/lib/cv/keyword-extractor";
import { getActiveScoringConfig } from "@/lib/config/loader";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ opportunityId: string }> },
) {
  const { opportunityId } = await params;
  const tailored = new URL(req.url).searchParams.get("tailored") !== "0";

  try {
    const opportunity = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      select: { id: true, title: true, company: true, description: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    const [cvSource, template] = await Promise.all([loadCVSourceData(), loadCVTemplate()]);

    let cvData = cvSource;
    if (tailored && opportunity.description) {
      const config = await getActiveScoringConfig();
      const analysis = analyzeJD(opportunity.description, config);
      cvData = tailorCV(cvSource, analysis);
    }

    const pdfBytes = await renderCVToPDF(cvData, template);

    const filename = `CV_${slugify(cvSource.identity.fullName)}_${slugify(opportunity.company)}.pdf`;

    return new NextResponse(pdfBytes as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[cv/download]", err);
    return NextResponse.json({ error: "Failed to render CV" }, { status: 500 });
  }
}

function slugify(s: string): string {
  return (s || "user")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
}