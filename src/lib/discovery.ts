// Shared discovery orchestration: fetch every source, score each job against
// the active profile, dedupe, and upsert into the DB. Used by both the
// /api/discover route (HTTP-triggered) and `npm run discover` (CLI-triggered)
// so the two never drift out of sync with each other.

import { fetchAllSources, type OpportunityChannel } from "@/lib/sources";
import { scoreJob } from "@/lib/scoring/job-scorer";
import type { ScoringConfig } from "@/lib/config/types";
import { prisma, withRetry } from "@/lib/db";
import { computeDedupHash } from "@/lib/dedup";
import { serializeList, serializeJson } from "@/lib/sql-arrays";

export interface DiscoveryStats {
  inserted: number;
  skipped: number;
  duplicates: number;
  sources: number;
  failedSources: string[];
  // Sources that ran without throwing but returned no listings at all —
  // distinct from failedSources, since a source can legitimately return an
  // empty array (no key configured, upstream blocked us, nothing posted).
  zeroResultSources: string[];
}

export async function runDiscovery(
  config: ScoringConfig,
  types?: OpportunityChannel[],
): Promise<DiscoveryStats> {
  const results = await fetchAllSources(types);

  let inserted = 0;
  let skipped = 0;
  let duplicates = 0;
  const failedSources: string[] = [];
  const zeroResultSources: string[] = [];

  for (const result of results) {
    if (result.error) {
      console.error(`[discover] source "${result.source}" failed:`, result.error);
      failedSources.push(result.source);
      continue;
    }

    if (result.jobs.length === 0) {
      zeroResultSources.push(result.source);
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
        const externalId = job.externalId ?? job.url;

        // If this exact (source, externalId) pair hasn't been seen before, check
        // whether the same job was already pulled in from a different source
        // (e.g. a company's own Greenhouse board plus an aggregator that mirrors
        // it) before creating a second row for it.
        const seenOnThisSource = await withRetry(() =>
          prisma.opportunity.findUnique({
            where: { source_externalId: { source: result.source, externalId } },
            select: { id: true },
          }),
        );
        if (!seenOnThisSource) {
          const seenElsewhere = await withRetry(() =>
            prisma.opportunity.findFirst({
              where: { dedupHash, NOT: { source: result.source } },
              select: { id: true },
            }),
          );
          if (seenElsewhere) {
            duplicates++;
            continue;
          }
        }

        await withRetry(() =>
          prisma.opportunity.upsert({
            where: {
              source_externalId: { source: result.source, externalId },
            },
            create: {
              type: (job.type ?? "JOB") as string,
              source: result.source,
              externalId,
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

  return { inserted, skipped, duplicates, sources: results.length, failedSources, zeroResultSources };
}
