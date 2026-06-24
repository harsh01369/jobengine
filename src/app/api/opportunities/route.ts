import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

const querySchema = z.object({
  status: z
    .enum([
      "NEW",
      "REVIEWED",
      "APPROVED",
      "REJECTED",
      "APPLIED",
      "INTERVIEW_SCHEDULED",
      "INTERVIEW_DONE",
      "OFFER",
      "WON",
      "CLOSED",
    ])
    .optional(),
  type: z.enum(["JOB", "FREELANCE"]).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { status, type, limit } = parsed.data;

  const where: Prisma.OpportunityWhereInput = {};
  if (status) where.status = status;
  if (type) where.type = type;

  try {
    const opportunities = await prisma.opportunity.findMany({
      where,
      orderBy: [{ score: "desc" }, { fetchedAt: "desc" }],
      take: limit,
    });

    return NextResponse.json({ opportunities, count: opportunities.length });
  } catch (err) {
    console.error("[opportunities] query failed:", err);
    return NextResponse.json({ error: "Database query failed" }, { status: 500 });
  }
}