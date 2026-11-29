// Job scoring engine: pure function, takes user config as input.
// No hardcoded profile data. Same algorithm as the original OIE engine
// but parameterised so every JobEngine deployment scores against its
// own user's preferences.

import type { ScoringConfig } from "@/lib/config/types";

export interface ScoredOpportunity {
  score: number;
  breakdown: {
    skillMatch: number;
    titleMatch: number;
    levelFit: number;
    remoteMatch: number;
    aiBonus: number;
    freshness: number;
    penalties: number;
  };
  matchedSkills: string[];
  matchedAiSkills: string[];
  flags: string[];
}

export function scoreJob(
  config: ScoringConfig,
  title: string,
  description: string,
  location: string | null,
  postedAt: Date | null,
  techStack: string[],
  company?: string,
): ScoredOpportunity {
  const safeTitle = title || "";
  const safeDesc = description || "";
  const text = `${safeTitle} ${safeDesc}`.toLowerCase();
  const titleLower = safeTitle.toLowerCase();
  const flags: string[] = [];

  const ZERO_RESULT: ScoredOpportunity = {
    score: 0,
    breakdown: { skillMatch: 0, titleMatch: 0, levelFit: 0, remoteMatch: 0, aiBonus: 0, freshness: 0, penalties: -1 },
    matchedSkills: [],
    matchedAiSkills: [],
    flags,
  };

  // --- BLACKLISTED COMPANIES ---
  const companyLower = (company ?? "").toLowerCase();
  for (const spam of config.blacklistedCompanies) {
    const spamLower = spam.toLowerCase();
    if (text.includes(spamLower) || companyLower.includes(spamLower)) {
      flags.push(`Blacklisted company: ${spam}`);
      return ZERO_RESULT;
    }
  }

  // --- NON-ENGLISH TITLE ---
  for (const word of config.nonEnglishTitleWords) {
    if (titleLower.includes(word.toLowerCase())) {
      flags.push(`Non-English title: ${word}`);
      return ZERO_RESULT;
    }
  }

  // --- WORK AUTHORIZATION ---
  for (const restriction of config.workAuthRestrictions) {
    if (text.includes(restriction.toLowerCase())) {
      flags.push(`Work auth restriction: ${restriction}`);
      return ZERO_RESULT;
    }
  }

  // --- EXCLUDED REGIONS ---
  for (const region of config.excludedRegions) {
    if (text.includes(region.toLowerCase())) {
      flags.push(`Excluded region: ${region}`);
      return ZERO_RESULT;
    }
  }

  // --- DEALBREAKERS ---
  for (const breaker of config.dealbreakers) {
    if (text.includes(breaker.toLowerCase())) {
      flags.push(`Dealbreaker: ${breaker}`);
      return ZERO_RESULT;
    }
  }

  // --- EXPERIENCE TOO HIGH ---
  for (const exp of config.rejectExperience) {
    if (text.includes(exp.toLowerCase())) {
      flags.push(`Experience too high: ${exp}`);
      return ZERO_RESULT;
    }
  }

  // --- LEVEL CHECKS ---
  // Hard-reject senior leadership titles. Startup-friendly variants get a
  // penalty rather than an outright reject because early-stage companies
  // often use "tech lead" / "engineering lead" for ICs.
  const startupFriendlyTitles = ["engineering manager", "engineering lead", "tech lead"];
  let seniorPenalty = 0;

  for (const level of config.rejectLevels) {
    if (titleLower.includes(level.toLowerCase())) {
      const isStartupFriendly = startupFriendlyTitles.some((t) => titleLower.includes(t));
      if (isStartupFriendly) {
        seniorPenalty = -0.15;
        flags.push(`Startup-friendly title: ${level} (-0.15 penalty)`);
        break;
      }
      flags.push(`Level too high: ${level}`);
      return ZERO_RESULT;
    }
  }

  // Detect startup signals so we can soften the "senior" penalty
  let startupHits = 0;
  for (const signal of config.startupSignals) {
    if (text.includes(signal.toLowerCase())) startupHits++;
  }
  const hasStartupSignals = startupHits >= 2;

  for (const level of config.softRejectLevels) {
    if (titleLower.includes(level.toLowerCase())) {
      if (hasStartupSignals) {
        seniorPenalty = -0.15;
        flags.push(`Senior title at startup (-0.15 penalty)`);
      } else {
        flags.push(`Level too high: ${level}`);
        return ZERO_RESULT;
      }
      break;
    }
  }

  // Senior signals in description (first 500 chars)
  const descStart = safeDesc.slice(0, 500).toLowerCase();
  const descStart300 = safeDesc.slice(0, 300).toLowerCase();
  const seniorDescPatterns = [
    /looking for (?:a |an )?senior/,
    /seeking (?:a |an )?senior/,
    /hiring (?:a |an )?senior/,
    /need (?:a |an )?senior/,
    /require (?:a |an )?senior/,
    /experienced senior/,
    /\bstaff engineer\b/,
    /\bstaff software\b/,
  ];
  const yearsExpPattern = /\b(?:8|9|10|12|15)\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)\b/;

  if (yearsExpPattern.test(descStart300)) {
    if (hasStartupSignals) {
      seniorPenalty = Math.min(seniorPenalty, -0.15);
      flags.push(`Senior-level in description (startup, -0.15 penalty)`);
    } else {
      flags.push(`Senior-level in description`);
      return ZERO_RESULT;
    }
  }
  for (const pattern of seniorDescPatterns) {
    if (pattern.test(descStart)) {
      if (hasStartupSignals) {
        seniorPenalty = Math.min(seniorPenalty, -0.15);
        flags.push(`Senior-level in description (startup, -0.15 penalty)`);
      } else {
        flags.push(`Senior-level in description`);
        return ZERO_RESULT;
      }
    }
  }

  // --- NON-DEV TITLE ---
  const devTitleWhitelist = ["qa engineer", "qa automation", "product engineer"];
  const isWhitelistedDevTitle = devTitleWhitelist.some((w) => titleLower.includes(w));
  let nonDevPenalty = 0;
  if (!isWhitelistedDevTitle) {
    for (const nonDev of config.nonDevTitles) {
      if (titleLower.includes(nonDev.toLowerCase())) {
        nonDevPenalty = -0.3;
        flags.push(`Non-dev title: ${nonDev}`);
        break;
      }
    }
  }

  // --- 1. SKILL MATCH (0.30 weight) ---
  const allSkills = [...config.skills.core, ...config.skills.strong, ...config.skills.bonus];
  const matchedSkills: string[] = [];
  for (const skill of allSkills) {
    const pattern = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(text) || techStack.some((t) => t.toLowerCase() === skill.toLowerCase())) {
      matchedSkills.push(skill);
    }
  }

  let skillScore = 0;
  for (const skill of matchedSkills) {
    if (config.skills.core.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      skillScore += 3;
    } else if (config.skills.strong.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      skillScore += 2;
    } else {
      skillScore += 1;
    }
  }
  const maxSkillScore = config.skills.core.length * 3 + config.skills.strong.length * 2;
  const skillMatch = maxSkillScore > 0 ? Math.min(1, skillScore / (maxSkillScore * 0.35)) : 0;

  // --- 2. TITLE MATCH (0.20 weight) ---
  let titleMatch = 0;
  for (const preferred of config.preferredTitles) {
    if (titleLower.includes(preferred.toLowerCase())) {
      titleMatch = 1;
      break;
    }
  }
  if (titleMatch === 0) {
    for (const preferred of config.preferredTitles) {
      if (text.includes(preferred.toLowerCase())) {
        titleMatch = 0.5;
        break;
      }
    }
  }

  // --- 3. LEVEL FIT (0.15 weight) ---
  const strongLevelSignals = [
    "junior", "mid-level", "mid level", "associate",
    "entry", "entry-level", "entry level", "graduate",
    "early career", "software engineer i", "swe i",
    "0-2 years", "1-2 years", "1-3 years", "2-3 years",
    "0+ years", "1+ year", "2+ years",
  ];
  const neutralLevelSignals = [
    "software engineer ii", "swe ii", "mid",
    "3-5 years", "3+ years", "4+ years",
  ];

  let levelFit = 0.6;
  for (const signal of strongLevelSignals) {
    if (text.includes(signal)) {
      levelFit = 1;
      break;
    }
  }
  if (levelFit < 1) {
    for (const signal of neutralLevelSignals) {
      if (text.includes(signal)) {
        levelFit = 0.7;
        break;
      }
    }
  }

  // --- 4. REMOTE MATCH (0.15 weight) ---
  let remoteMatch = 0;
  const remoteKeywords = [
    "remote", "work from anywhere", "work from home", "distributed",
    "async", "fully remote", "remote-first",
  ];
  for (const keyword of remoteKeywords) {
    if (text.includes(keyword)) {
      remoteMatch = 1;
      break;
    }
  }
  if (location) {
    const locLower = location.toLowerCase();
    if (locLower.includes("remote") || locLower.includes("anywhere") || locLower.includes("worldwide")) {
      remoteMatch = 1;
    }
  }
  if (remoteMatch === 0) {
    flags.push("No clear remote signal");
    if (location) {
      const locLower = location.toLowerCase();
      const onSiteSignals = ["on-site", "onsite", "in-office", "in office", "hybrid", "on site"];
      for (const signal of onSiteSignals) {
        if (locLower.includes(signal)) {
          flags.push(`Non-remote location: ${signal}`);
          return { ...ZERO_RESULT, flags };
        }
      }
    }
  }

  // --- 5. AI BONUS (0.10 weight) ---
  const matchedAiSkills: string[] = [];
  for (const skill of config.skills.ai) {
    const pattern = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(text)) {
      matchedAiSkills.push(skill);
    }
  }
  const aiBonus = Math.min(1, matchedAiSkills.length / 3);

  // --- 6. FRESHNESS (0.10 weight) ---
  let freshness = 0.85;
  if (postedAt) {
    const daysSincePosted = (Date.now() - postedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSincePosted <= 1) freshness = 1;
    else if (daysSincePosted <= 3) freshness = 0.9;
    else if (daysSincePosted <= 7) freshness = 0.7;
    else if (daysSincePosted <= 14) freshness = 0.5;
    else if (daysSincePosted <= 30) freshness = 0.3;
    else freshness = 0.1;
  }

  // --- PENALTIES (avoid-stack and domain gaps) ---
  let penalties = 0;

  for (const avoid of config.skills.avoid) {
    const escaped = avoid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hasNonWordStart = !/^\w/.test(avoid);
    const hasNonWordEnd = !/\w$/.test(avoid);
    const prefix = hasNonWordStart ? "(?:^|\\s|[^\\w])" : "\\b";
    const suffix = hasNonWordEnd ? "(?:\\s|[^\\w]|$)" : "\\b";
    const pattern = new RegExp(`${prefix}${escaped}${suffix}`, "i");
    if (pattern.test(text)) {
      if (pattern.test(titleLower)) {
        penalties -= 0.3;
        flags.push(`Wrong stack in title: ${avoid}`);
      } else {
        const titleAndStart = `${safeTitle} ${safeDesc.slice(0, 200)}`.toLowerCase();
        if (pattern.test(titleAndStart)) {
          penalties -= 0.15;
          flags.push(`Wrong stack in primary: ${avoid}`);
        } else {
          penalties -= 0.03;
        }
      }
    }
  }

  // Domain-specific skills the user might not know, these create gaps when prominent
  const domainSpecificSkills: [string, string][] = [
    ["arcgis", "GIS/ArcGIS"], ["esri", "GIS/Esri"],
    ["kubernetes", "Kubernetes"], ["k8s", "Kubernetes"],
    ["terraform", "Terraform"], ["ansible", "Ansible"],
    ["kafka", "Kafka"], ["spark", "Apache Spark"],
    ["hadoop", "Hadoop"], ["airflow", "Apache Airflow"],
    ["unity", "Unity"], ["unreal", "Unreal Engine"],
    ["solidity", "Solidity"], ["blockchain", "Blockchain"],
    ["salesforce", "Salesforce"], ["sap", "SAP"],
    ["embedded", "Embedded systems"], ["firmware", "Firmware"],
  ];

  for (const [keyword, label] of domainSpecificSkills) {
    // Only penalise if the user explicitly listed this in skills.avoid
    if (!config.skills.avoid.some((a) => a.toLowerCase() === keyword)) continue;

    const pattern = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(titleLower)) {
      penalties -= 0.2;
      flags.push(`Domain gap in title: ${label}`);
    } else if (pattern.test(`${safeTitle} ${safeDesc.slice(0, 300)}`.toLowerCase())) {
      penalties -= 0.1;
      flags.push(`Domain gap in primary: ${label}`);
    }
  }

  // --- 7. STARTUP BONUS (up to +0.08) ---
  const startupBonus = Math.min(0.08, startupHits * 0.02);
  if (startupBonus > 0) {
    flags.push(`Startup signal (+${startupBonus.toFixed(2)})`);
  }

  // --- FINAL SCORE ---
  const weightedScore =
    skillMatch * 0.3 +
    titleMatch * 0.2 +
    levelFit * 0.15 +
    remoteMatch * 0.15 +
    aiBonus * 0.1 +
    freshness * 0.1 +
    startupBonus +
    penalties +
    nonDevPenalty +
    seniorPenalty;

  const score = Math.max(0, Math.min(1, weightedScore));

  return {
    score: Math.round(score * 100) / 100,
    breakdown: {
      skillMatch: Math.round(skillMatch * 100) / 100,
      titleMatch,
      levelFit,
      remoteMatch,
      aiBonus: Math.round(aiBonus * 100) / 100,
      freshness,
      penalties: Math.round(penalties * 100) / 100,
    },
    matchedSkills,
    matchedAiSkills,
    flags,
  };
}