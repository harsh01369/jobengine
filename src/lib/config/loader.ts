// Loads the active scoring config from the database, falling back to the
// shipped defaults when no UserProfile row exists yet (first run).
// v1 = single-user: we always read the first profile row. Multi-tenant
// support can be layered on later by selecting by userId.

import { prisma } from "@/lib/db";
import { DEFAULT_SCORING_CONFIG, DEFAULT_APPLICANT_PROFILE } from "./default-profile";
import type { ScoringConfig, ApplicantProfile } from "./types";
import { parseList, parseJson } from "@/lib/sql-arrays";

type DbProfile = Awaited<ReturnType<typeof prisma.userProfile.findFirst>>;

let cached: { config: ScoringConfig; ts: number } | null = null;
const CACHE_MS = 60 * 1000;

function profileToConfig(row: NonNullable<DbProfile>): ScoringConfig {
  // Database arrays/strings override the shipped defaults; anything missing
  // falls through to DEFAULT_SCORING_CONFIG so the engine never crashes on
  // partially-configured profiles.
  const core = parseList(row.coreSkills);
  const strong = parseList(row.strongSkills);
  const ai = parseList(row.aiSkills);
  const bonus = parseList(row.bonusSkills);
  const avoid = parseList(row.avoidSkills);

  const targetTitles = parseList(row.targetTitles);
  const rejectLevels = parseList(row.rejectLevels);
  const softRejectLevels = parseList(row.softRejectLevels);
  const rejectExperience = parseList(row.rejectExperience);
  const nonDevTitles = parseList(row.nonDevTitles);

  const targetRegions = parseList(row.targetRegions);
  const excludedRegions = parseList(row.excludedRegions);

  const dealbreakers = parseList(row.dealbreakers);
  const blacklistedCompanies = parseList(row.blacklistedCompanies);
  const workAuthRestrictions = parseList(row.workAuthRestrictions);
  const startupSignals = parseList(row.startupSignals);

  return {
    name: `${row.firstName} ${row.lastName}`.trim() || DEFAULT_SCORING_CONFIG.name,
    email: row.email,
    location: row.location ?? undefined,
    portfolioUrl: row.portfolioUrl ?? undefined,

    skills: {
      core: core.length ? core : DEFAULT_SCORING_CONFIG.skills.core,
      strong: strong.length ? strong : DEFAULT_SCORING_CONFIG.skills.strong,
      ai: ai.length ? ai : DEFAULT_SCORING_CONFIG.skills.ai,
      bonus: bonus.length ? bonus : DEFAULT_SCORING_CONFIG.skills.bonus,
      avoid: avoid.length ? avoid : DEFAULT_SCORING_CONFIG.skills.avoid,
    },

    preferredTitles: targetTitles.length ? targetTitles : DEFAULT_SCORING_CONFIG.preferredTitles,
    rejectLevels: rejectLevels.length ? rejectLevels : DEFAULT_SCORING_CONFIG.rejectLevels,
    softRejectLevels: softRejectLevels.length
      ? softRejectLevels
      : DEFAULT_SCORING_CONFIG.softRejectLevels,
    rejectExperience: rejectExperience.length
      ? rejectExperience
      : DEFAULT_SCORING_CONFIG.rejectExperience,
    nonDevTitles: nonDevTitles.length ? nonDevTitles : DEFAULT_SCORING_CONFIG.nonDevTitles,

    targetRegions: targetRegions.length ? targetRegions : DEFAULT_SCORING_CONFIG.targetRegions,
    excludedRegions,

    salary:
      parseJson<Record<string, { min: number; max: number }>>(row.salaryByCurrency) ??
      DEFAULT_SCORING_CONFIG.salary,

    dealbreakers: dealbreakers.length ? dealbreakers : DEFAULT_SCORING_CONFIG.dealbreakers,
    blacklistedCompanies,
    workAuthRestrictions: workAuthRestrictions.length
      ? workAuthRestrictions
      : DEFAULT_SCORING_CONFIG.workAuthRestrictions,
    nonEnglishTitleWords: DEFAULT_SCORING_CONFIG.nonEnglishTitleWords,
    startupSignals: startupSignals.length ? startupSignals : DEFAULT_SCORING_CONFIG.startupSignals,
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
    workAuth: parseJson<ApplicantProfile["workAuth"]>(row.workAuth) ?? {},
    willingToRelocate: row.willingToRelocate,
    remotePreferred: row.remotePreferred,
    languages:
      parseJson<{ language: string; level: string }[]>(row.languages) ??
      DEFAULT_APPLICANT_PROFILE.languages,
  };
}