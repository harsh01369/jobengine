// Loads the active scoring config from the database, falling back to the
// shipped defaults when no UserProfile row exists yet (first run).
// v1 = single-user: we always read the first profile row. Multi-tenant
// support can be layered on later by selecting by userId.

import { prisma } from "@/lib/db";
import { DEFAULT_SCORING_CONFIG, DEFAULT_APPLICANT_PROFILE } from "./default-profile";
import type { ScoringConfig, ApplicantProfile } from "./types";

type DbProfile = Awaited<ReturnType<typeof prisma.userProfile.findFirst>>;

let cached: { config: ScoringConfig; ts: number } | null = null;
const CACHE_MS = 60 * 1000;

function profileToConfig(row: NonNullable<DbProfile>): ScoringConfig {
  // Database arrays/strings override the shipped defaults; anything missing
  // falls through to DEFAULT_SCORING_CONFIG so the engine never crashes on
  // partially-configured profiles.
  return {
    name: `${row.firstName} ${row.lastName}`.trim() || DEFAULT_SCORING_CONFIG.name,
    email: row.email,
    location: row.location ?? undefined,
    portfolioUrl: row.portfolioUrl ?? undefined,

    skills: {
      core: row.coreSkills.length ? row.coreSkills : DEFAULT_SCORING_CONFIG.skills.core,
      strong: row.strongSkills.length ? row.strongSkills : DEFAULT_SCORING_CONFIG.skills.strong,
      ai: row.aiSkills.length ? row.aiSkills : DEFAULT_SCORING_CONFIG.skills.ai,
      bonus: row.bonusSkills.length ? row.bonusSkills : DEFAULT_SCORING_CONFIG.skills.bonus,
      avoid: row.avoidSkills.length ? row.avoidSkills : DEFAULT_SCORING_CONFIG.skills.avoid,
    },

    preferredTitles: row.targetTitles.length
      ? row.targetTitles
      : DEFAULT_SCORING_CONFIG.preferredTitles,
    rejectLevels: row.rejectLevels.length
      ? row.rejectLevels
      : DEFAULT_SCORING_CONFIG.rejectLevels,
    softRejectLevels: row.softRejectLevels.length
      ? row.softRejectLevels
      : DEFAULT_SCORING_CONFIG.softRejectLevels,
    rejectExperience: row.rejectExperience.length
      ? row.rejectExperience
      : DEFAULT_SCORING_CONFIG.rejectExperience,
    nonDevTitles: row.nonDevTitles.length
      ? row.nonDevTitles
      : DEFAULT_SCORING_CONFIG.nonDevTitles,

    targetRegions: row.targetRegions.length
      ? row.targetRegions
      : DEFAULT_SCORING_CONFIG.targetRegions,
    excludedRegions: row.excludedRegions,

    salary: (row.salaryByCurrency as Record<string, { min: number; max: number }> | null) ??
      DEFAULT_SCORING_CONFIG.salary,

    dealbreakers: row.dealbreakers.length
      ? row.dealbreakers
      : DEFAULT_SCORING_CONFIG.dealbreakers,
    blacklistedCompanies: row.blacklistedCompanies,
    workAuthRestrictions: row.workAuthRestrictions.length
      ? row.workAuthRestrictions
      : DEFAULT_SCORING_CONFIG.workAuthRestrictions,
    nonEnglishTitleWords: DEFAULT_SCORING_CONFIG.nonEnglishTitleWords,
    startupSignals: row.startupSignals.length
      ? row.startupSignals
      : DEFAULT_SCORING_CONFIG.startupSignals,
  };
}

export async function getActiveScoringConfig(): Promise<ScoringConfig> {
  if (cached && Date.now() - cached.ts < CACHE_MS) {
    return cached.config;
  }

  const row = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
  });

  const config = row ? profileToConfig(row) : DEFAULT_SCORING_CONFIG;
  cached = { config, ts: Date.now() };
  return config;
}

export function clearConfigCache() {
  cached = null;
}

export async function getActiveApplicantProfile(): Promise<ApplicantProfile> {
  const row = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
  });

  if (!row) return DEFAULT_APPLICANT_PROFILE;

  return {
    firstName: row.firstName,
    lastName: row.lastName,
    fullName: `${row.firstName} ${row.lastName}`.trim(),
    email: row.email,
    phone: row.phone ?? undefined,
    location: row.location ?? undefined,
    portfolio: row.portfolioUrl ?? undefined,
    github: row.githubUrl ?? undefined,
    linkedin: row.linkedinUrl ?? undefined,
    degreeTitle: row.degreeTitle ?? undefined,
    university: row.university ?? undefined,
    graduationYear: row.graduationYear ?? undefined,
    gpa: row.gpa ?? undefined,
    yearsExperience: {},
    salaryMin: DEFAULT_APPLICANT_PROFILE.salaryMin,
    salaryPreferred: DEFAULT_APPLICANT_PROFILE.salaryPreferred,
    salaryCurrency: DEFAULT_APPLICANT_PROFILE.salaryCurrency,
    workAuth: (row.workAuth as ApplicantProfile["workAuth"] | null) ?? {},
    willingToRelocate: row.willingToRelocate,
    remotePreferred: row.remotePreferred,
    languages:
      (row.languages as { language: string; level: string }[] | null) ??
      DEFAULT_APPLICANT_PROFILE.languages,
  };
}