import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const type = url.searchParams.get("type");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 500);

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (type) where.type = type;

  const opportunities = await prisma.opportunity.findMany({
    where,
    orderBy: [{ score: "desc" }, { fetchedAt: "desc" }],
    take: limit,
  });

  return NextResponse.json({ opportunities, count: opportunities.length });
}