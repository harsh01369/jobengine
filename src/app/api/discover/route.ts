import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchAllSources, type OpportunityChannel } from "@/lib/sources";
import { scoreJob } from "@/lib/scoring/job-scorer";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { prisma, withRetry } from "@/lib/db";
import { computeDedupHash } from "@/lib/dedup";
import { serializeList, serializeJson } from "@/lib/sql-arrays";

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

  const config = await getActiveScoringConfig();
  const results = await fetchAllSources(types);

  let inserted = 0;
  let skipped = 0;
  const failedSources: string[] = [];

  for (const result of results) {
    if (result.error) {
      console.error(`[discover] source "${result.source}" failed:`, result.error);
      failedSources.push(result.source);
      continue;
    }

    for (const job of result.jobs) {
      try {
        const scored = scoreJob(
          config,
          job.title,
          job.description ?? "",
          job.location ?? null,
          job.postedAt ?? null,
          job.techStack ?? [],
          job.company,
        );

        if (scored.score === 0) {
          skipped++;
          continue;
        }

        const dedupHash = computeDedupHash(job.title, job.company);
        const scoreBreakdownJson = serializeJson(scored.breakdown);

        await withRetry(() =>
          prisma.opportunity.upsert({
            where: {
              source_externalId: {
                source: result.source,
                externalId: job.externalId ?? job.url,
              },
            },
            create: {
              type: (job.type ?? "JOB") as string,
              source: result.source,
              externalId: job.externalId ?? job.url,
              title: job.title,
              company: job.company,
              companyUrl: job.companyUrl,
              url: job.url,
              description: job.description ?? "",
              location: job.location,
              salary: job.salary,
              techStack: serializeList(job.techStack ?? []),
              level: job.level,
              postedAt: job.postedAt,
              score: scored.score,
              scoreBreakdown: scoreBreakdownJson ?? undefined,
              dedupHash,
            },
            update: {
              score: scored.score,
              scoreBreakdown: scoreBreakdownJson ?? undefined,
              salary: job.salary,
              location: job.location,
              postedAt: job.postedAt,
            },
          }),
        );
        inserted++;
      } catch (err) {
        console.error(`[discover] upsert failed for "${job.title}":`, err);
        if (!failedSources.includes(result.source)) {
          failedSources.push(result.source);
        }
      }
    }
  }

  return NextResponse.json({
    inserted,
    skipped,
    sources: results.length,
    failedSources: failedSources.slice(0, 20),
  });
}