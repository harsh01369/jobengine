// Seeds the database with a starter UserProfile row using the defaults
// shipped in src/lib/config/default-profile.ts. Idempotent — if a profile
// already exists this script does nothing and reports back.

import "dotenv/config";
import { prisma } from "@/lib/db";
import { DEFAULT_SCORING_CONFIG } from "@/lib/config/default-profile";

async function main() {
  const existing = await prisma.userProfile.findFirst();
  if (existing) {
    console.log(`Profile already exists for ${existing.email}. Skipping seed.`);
    console.log(`Edit it in Prisma Studio: npm run db:studio`);
    return;
  }

  const profile = await prisma.userProfile.create({
    data: {
      firstName: process.env.DEFAULT_USER_NAME?.split(" ")[0] ?? "First",
      lastName: process.env.DEFAULT_USER_NAME?.split(" ").slice(1).join(" ") || "Last",
      email: "user@example.com",

      coreSkills: [...DEFAULT_SCORING_CONFIG.skills.core],
      strongSkills: [...DEFAULT_SCORING_CONFIG.skills.strong],
      aiSkills: [...DEFAULT_SCORING_CONFIG.skills.ai],
      bonusSkills: [...DEFAULT_SCORING_CONFIG.skills.bonus],
      avoidSkills: [...DEFAULT_SCORING_CONFIG.skills.avoid],

      targetTitles: [...DEFAULT_SCORING_CONFIG.preferredTitles],
      rejectLevels: [...DEFAULT_SCORING_CONFIG.rejectLevels],
      softRejectLevels: [...DEFAULT_SCORING_CONFIG.softRejectLevels],
      rejectExperience: [...DEFAULT_SCORING_CONFIG.rejectExperience],
      nonDevTitles: [...DEFAULT_SCORING_CONFIG.nonDevTitles],

      targetRegions: [...DEFAULT_SCORING_CONFIG.targetRegions],
      excludedRegions: [],

      dealbreakers: [...DEFAULT_SCORING_CONFIG.dealbreakers],
      blacklistedCompanies: [],
      workAuthRestrictions: [...DEFAULT_SCORING_CONFIG.workAuthRestrictions],
      startupSignals: [...DEFAULT_SCORING_CONFIG.startupSignals],
      keyPhrases: [],

      remotePreferred: true,
      willingToRelocate: false,
      salaryByCurrency: DEFAULT_SCORING_CONFIG.salary,
    },
  });

  console.log(`Seeded profile: ${profile.firstName} ${profile.lastName} <${profile.email}>`);
  console.log(`Edit it: npm run db:studio  (then update fields in UserProfile)`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});