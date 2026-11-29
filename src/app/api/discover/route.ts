import { NextResponse } from "next/server";
import { z } from "zod";
import type { OpportunityChannel } from "@/lib/sources";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { runDiscovery } from "@/lib/discovery";

export const maxDuration = 300;

const discoverSchema = z.object({
  types: z.array(z.enum(["JOB", "FREELANCE"])).optional(),
});

export async function POST(req: Request) {
  let types: OpportunityChannel[] | undefined;
  try {
    const body = await req.json().catch(() => ({}));
    types = discoverSchema.parse(body).types;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body. Expected { types?: ('JOB' | 'FREELANCE')[] }" },
      { status: 400 },
    );
  }

  let config;
  try {
    config = await getActiveScoringConfig();
  } catch (err) {
    console.error("[discover] failed before sources could be fetched:", err);
    return NextResponse.json(
      { error: "Discovery failed to start. Check that the database is reachable." },
      { status: 500 },
    );
  }

  const stats = await runDiscovery(config, types);

  return NextResponse.json({
    inserted: stats.inserted,
    skipped: stats.skipped,
    duplicates: stats.duplicates,
    sources: stats.sources,
    failedSources: stats.failedSources.slice(0, 20),
    zeroResultSources: stats.zeroResultSources.slice(0, 20),
  });
}
