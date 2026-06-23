// Scoring configuration — replaces the hardcoded profile that lived in
// the original engine. Every field is user-editable through the dashboard
// and persisted in the UserProfile table (see prisma/schema.prisma).

export interface ScoringConfig {
  // Identity (used by CV/cover letter generation, not scoring)
  name: string;
  email: string;
  location?: string;
  portfolioUrl?: string;

  // Skills the user wants matched in JDs
  skills: {
    core: readonly string[];
    strong: readonly string[];
    ai: readonly string[];
    bonus: readonly string[];
    avoid: readonly string[];
  };

  // Title preferences
  preferredTitles: readonly string[];
  rejectLevels: readonly string[];      // hard reject if title contains
  softRejectLevels: readonly string[];  // penalty at startups, reject elsewhere
  rejectExperience: readonly string[];  // "5+ years", "8+ years", etc.
  nonDevTitles: readonly string[];      // heavy penalty if title matches

  // Geographic filters
  targetRegions: readonly string[];
  excludedRegions: readonly string[];

  // Compensation expectations
  salary: Record<string, { min: number; max: number }>;

  // Dealbreakers and signals
  dealbreakers: readonly string[];
  blacklistedCompanies: readonly string[];
  workAuthRestrictions: readonly string[];
  nonEnglishTitleWords: readonly string[];
  startupSignals: readonly string[];
}

export interface ApplicantProfile {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  portfolio?: string;
  github?: string;
  linkedin?: string;
  degreeTitle?: string;
  university?: string;
  graduationYear?: number;
  gpa?: string;
  yearsExperience: Record<string, number>;
  salaryMin?: number;
  salaryPreferred?: number;
  salaryCurrency?: string;
  workAuth: {
    US?: "authorized" | "needsSponsorship" | "noAuth";
    UK?: "authorized" | "needsSponsorship" | "noAuth";
    EU?: "authorized" | "needsSponsorship" | "noAuth";
  };
  willingToRelocate: boolean;
  remotePreferred: boolean;
  languages: { language: string; level: string }[];
}