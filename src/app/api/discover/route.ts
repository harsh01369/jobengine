import { NextResponse } from "next/server";
import { fetchAllSources, type OpportunityChannel } from "@/lib/sources";
import { scoreJob } from "@/lib/scoring/job-scorer";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { prisma, withRetry } from "@/lib/db";
import { computeDedupHash } from "@/lib/dedup";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { types } = (await req.json().catch(() => ({}))) as {
    types?: OpportunityChannel[];
  };

  const config = await getActiveScoringConfig();
  const results = await fetchAllSources(types);

  let inserted = 0;
  let skipped = 0;
  const errors: { source: string; error: string }[] = [];

  for (const result of results) {
    if (result.error) {
      errors.push({ source: result.source, error: result.error });
      continue;
    }

    for (const job of result.jobs) {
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

      try {
        await withRetry(() =>
          prisma.opportunity.upsert({
            where: {
              source_externalId: {
                source: result.source,
                externalId: job.externalId ?? job.url,
              },
            },
            create: {
              type: (job.type ?? "JOB") as "JOB" | "FREELANCE",
              source: result.source,
              externalId: job.externalId ?? job.url,
              title: job.title,
              company: job.company,
              companyUrl: job.companyUrl,
              url: job.url,
              description: job.description ?? "",
              location: job.location,
              salary: job.salary,
              techStack: job.techStack ?? [],
              level: job.level,
              postedAt: job.postedAt,
              score: scored.score,
              scoreBreakdown: scored.breakdown as object,
              dedupHash,
            },
            update: {
              score: scored.score,
              scoreBreakdown: scored.breakdown as object,
              salary: job.salary,
              location: job.location,
              postedAt: job.postedAt,
            },
          }),
        );
        inserted++;
      } catch (err) {
        errors.push({
          source: result.source,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  return NextResponse.json({
    inserted,
    skipped,
    sources: results.length,
    errors: errors.slice(0, 20),
  });
}