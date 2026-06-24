// Seeds the database with a starter UserProfile + one example UserProject
// + one starter UserCVData row so the CV download and cover letter
// endpoints have something to render on first run. Idempotent — running
// twice does nothing the second time.

import "dotenv/config";
import { prisma } from "@/lib/db";
import { DEFAULT_SCORING_CONFIG } from "@/lib/config/default-profile";
import { serializeList, serializeJson } from "@/lib/sql-arrays";

async function main() {
  const existing = await prisma.userProfile.findFirst();
  if (existing) {
    console.log(`Profile already exists for ${existing.email}. Skipping seed.`);
    console.log(`Edit it: npm run db:studio  (open the UserProfile row)`);
    return;
  }

  const defaultName = process.env.DEFAULT_USER_NAME ?? "First Last";
  const [first, ...rest] = defaultName.split(" ");
  const last = rest.join(" ") || "Last";

  const profile = await prisma.userProfile.create({
    data: {
      firstName: first || "First",
      lastName: last,
      email: "user@example.com",

      coreSkills: serializeList(DEFAULT_SCORING_CONFIG.skills.core),
      strongSkills: serializeList(DEFAULT_SCORING_CONFIG.skills.strong),
      aiSkills: serializeList(DEFAULT_SCORING_CONFIG.skills.ai),
      bonusSkills: serializeList(DEFAULT_SCORING_CONFIG.skills.bonus),
      avoidSkills: serializeList(DEFAULT_SCORING_CONFIG.skills.avoid),

      targetTitles: serializeList(DEFAULT_SCORING_CONFIG.preferredTitles),
      rejectLevels: serializeList(DEFAULT_SCORING_CONFIG.rejectLevels),
      softRejectLevels: serializeList(DEFAULT_SCORING_CONFIG.softRejectLevels),
      rejectExperience: serializeList(DEFAULT_SCORING_CONFIG.rejectExperience),
      nonDevTitles: serializeList(DEFAULT_SCORING_CONFIG.nonDevTitles),

      targetRegions: serializeList(DEFAULT_SCORING_CONFIG.targetRegions),
      excludedRegions: serializeList([]),

      dealbreakers: serializeList(DEFAULT_SCORING_CONFIG.dealbreakers),
      blacklistedCompanies: serializeList([]),
      workAuthRestrictions: serializeList(DEFAULT_SCORING_CONFIG.workAuthRestrictions),
      startupSignals: serializeList(DEFAULT_SCORING_CONFIG.startupSignals),
      keyPhrases: serializeList([]),

      remotePreferred: true,
      willingToRelocate: false,
      salaryByCurrency: serializeJson(DEFAULT_SCORING_CONFIG.salary),

      projects: {
        create: [
          {
            name: "Example Project",
            tagline: "A short one-line description shown in CV cover letters",
            description:
              "Replace this with a paragraph describing what you built, who it was for, and what problem it solved. The cover letter generator uses this to ground its references.",
            technologies: serializeList(["React", "TypeScript", "Node.js", "PostgreSQL"]),
            metrics: serializeJson([
              { label: "Users", value: "N/A — replace with real metric" },
              { label: "Uptime", value: "N/A" },
            ]),
            domains: serializeList(["full-stack", "production"]),
            highlights: serializeList([
              "Replace these bullets with real outcomes from a project you shipped",
              "Each bullet should mention a concrete technology + a measurable result",
              "The CV tailorer reorders these by JD keyword overlap, so include specifics",
            ]),
            order: 0,
          },
        ],
      },

      cvData: {
        create: {
          summary:
            "Engineer with experience shipping production web applications. Replace this paragraph with your own summary before using the generated CV for real applications.",
          experience: serializeJson([
            {
              title: "Most Recent Role",
              company: "Company Name",
              dates: "YYYY-MM - Present",
              location: "City, Country",
              bullets: [
                "Replace with your real responsibilities — include technologies and outcomes",
                "Each bullet should be one sentence and contain at least one quantifiable metric",
                "Lead with the verb: 'Shipped X' beats 'I was responsible for X'",
              ],
            },
          ]) ?? "[]",
          education: serializeJson([
            {
              degree: "Your Degree",
              institution: "Your University",
              dates: "YYYY",
              detail: "Add GPA, relevant coursework, or honors here",
            },
          ]) ?? "[]",
          skillSections:
            serializeJson({
              Languages: "TypeScript, JavaScript, Python",
              Frontend: "React, Next.js, Tailwind CSS",
              Backend: "Node.js, Express, REST APIs",
              Databases: "PostgreSQL, MongoDB",
              Tools: "Git, Docker, Vercel",
            }) ?? "{}",
        },
      },
    },
  });

  console.log("\n--- Seeded ---");
  console.log(`Profile: ${profile.firstName} ${profile.lastName} <${profile.email}>`);
  console.log(`+ 1 example project, 1 starter CV record\n`);
  console.log("Replace placeholder content with your real data:");
  console.log("  npm run db:studio    # open Prisma Studio");
  console.log("\nThen fetch jobs:");
  console.log("  npm run discover");
  console.log("\nAnd browse:");
  console.log("  npm run dev          # http://localhost:3000");

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});