// CLI entry for batch discovery, run via `npm run discover`.

import "dotenv/config";
import type { OpportunityChannel } from "@/lib/sources";
import { getActiveScoringConfig } from "@/lib/config/loader";
import { runDiscovery } from "@/lib/discovery";
import { prisma } from "@/lib/db";

async function main() {
  const typesEnv = process.env.DISCOVER_TYPES;
  const types: OpportunityChannel[] | undefined = typesEnv
    ? (typesEnv.split(",").map((t: string) => t.trim()) as OpportunityChannel[])
    : undefined;

  console.log(`\n--- JobEngine discover ${types ? `(${types.join(",")})` : "(all)"} ---\n`);

  const config = await getActiveScoringConfig();
  console.log(`Scoring against: ${config.name} (${config.email})`);
  console.log(`Core skills: ${config.skills.core.length}, target titles: ${config.preferredTitles.length}\n`);

  const stats = await runDiscovery(config, types);

  console.log(`\n--- Done ---`);
  console.log(`Inserted/updated: ${stats.inserted}`);
  console.log(`Skipped (zero score): ${stats.skipped}`);
  console.log(`Duplicates (same job, different source): ${stats.duplicates}`);
  console.log(`Sources with errors: ${stats.failedSources.length}${stats.failedSources.length ? ` (${stats.failedSources.join(", ")})` : ""}`);
  console.log(`Sources with zero results: ${stats.zeroResultSources.length}${stats.zeroResultSources.length ? ` (${stats.zeroResultSources.join(", ")})` : ""}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
