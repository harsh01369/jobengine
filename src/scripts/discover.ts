// CLI entry for batch discovery — run via `npm run discover`.

import "dotenv/config";
import { fetchAllSources, type OpportunityChannel } from "@/lib/sources";
import { scoreJob } from "@/lib/scoring/job-scorer";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { prisma, withRetry } from "@/lib/db";
import { computeDedupHash } from "@/lib/dedup";
import { serializeList, serializeJson } from "@/lib/sql-arrays";

async function main() {
  const typesEnv = process.env.DISCOVER_TYPES;
  const types: OpportunityChannel[] | undefined = typesEnv
    ? (typesEnv.split(",").map((t: string) => t.trim()) as OpportunityChannel[])
    : undefined;

  console.log(`\n--- JobEngine discover ${types ? `(${types.join(",")})` : "(all)"} ---\n`);

  const config = await getActiveScoringConfig();
  console.log(`Scoring against: ${config.name} (${config.email})`);
  console.log(`Core skills: ${config.skills.core.length}, target titles: ${config.preferredTitles.length}\n`);

  const results = await fetchAllSources(types);

  let inserted = 0;
  let skipped = 0;
  let errors = 0;

  for (const result of results) {
    if (result.error) {
      console.warn(`  ${result.source}: ERROR ${result.error}`);
      errors++;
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

      const scoreBreakdownJson = serializeJson(scored.breakdown);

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
              dedupHash: computeDedupHash(job.title, job.company),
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
        console.error(`  Upsert error: ${err instanceof Error ? err.message : err}`);
        errors++;
      }
    }
  }

  console.log(`\n--- Done ---`);
  console.log(`Inserted/updated: ${inserted}`);
  console.log(`Skipped (zero score): ${skipped}`);
  console.log(`Errors: ${errors}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});