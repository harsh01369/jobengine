// Loads the active user's CV data from the database and assembles it into
// the shape expected by the PDF renderer. Falls back to a minimal example
// when no UserCVData row exists, so /api/cv/download never 500s on first run.

import { prisma } from "@/lib/db";
import { getActiveApplicantProfile } from "@/lib/config/loader";
import { parseList, parseJson } from "@/lib/sql-arrays";
import type { CVSourceData, ExperienceEntry, ProjectEntry, EducationEntry, CVTemplate } from "./cv-generator";

// Separate from loadCVSourceData() on purpose: which template to render is a
// rendering concern, not part of the CV's actual content, so it doesn't
// belong on CVSourceData itself.
export async function loadCVTemplate(): Promise<CVTemplate> {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
    select: { cvData: { select: { cvTemplate: true } } },
  });
  const value = profile?.cvData?.cvTemplate;
  return value === "modern" ? "modern" : "classic";
}

interface RawExperienceRow {
  title: string;
  company: string;
  companyNote?: string | null;
  dates: string;
  location?: string | null;
  bullets: string[];
}

interface RawEducationRow {
  degree: string;
  institution: string;
  dates: string;
  detail?: string;
}

export async function loadCVSourceData(): Promise<CVSourceData> {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
    include: { projects: { orderBy: { order: "asc" } }, cvData: true },
  });

  const applicant = await getActiveApplicantProfile();

  if (!profile) {
    return buildPlaceholderCV(applicant.fullName);
  }

  const projects: ProjectEntry[] = profile.projects.map((p) => {
    const highlights = parseList(p.highlights);
    const technologies = parseList(p.technologies);
    return {
      name: p.name,
      tech: technologies.join(", "),
      bullets: highlights.length > 0 ? highlights : [p.description],
    };
  });

  const contactParts = [profile.location, profile.email, profile.phone].filter(
    (v): v is string => Boolean(v),
  );

  const linkParts = [profile.linkedinUrl, profile.githubUrl, profile.portfolioUrl].filter(
    (v): v is string => Boolean(v),
  );

  const rawExperience = profile.cvData
    ? parseJson<RawExperienceRow[]>(profile.cvData.experience) ?? []
    : [];
  const experience: ExperienceEntry[] = rawExperience.map((e) => ({
    title: e.title,
    company: e.company,
    companyNote: e.companyNote,
    dates: e.dates,
    location: e.location,
    bullets: Array.isArray(e.bullets) ? e.bullets : [],
  }));

  const rawEducation = profile.cvData
    ? parseJson<RawEducationRow[]>(profile.cvData.education) ?? []
    : [];

  const education: EducationEntry[] =
    rawEducation.length > 0
      ? rawEducation.map((e) => ({
          degree: e.degree,
          institution: e.institution,
          dates: e.dates,
          detail: e.detail,
        }))
      : profile.degreeTitle
        ? [
            {
              degree: profile.degreeTitle,
              institution: profile.university ?? "",
              dates: profile.graduationYear ? String(profile.graduationYear) : "",
              detail: profile.gpa ? `GPA: ${profile.gpa}` : undefined,
            },
          ]
        : [];

  const skills =
    (profile.cvData ? parseJson<Record<string, string>>(profile.cvData.skillSections) : null) ?? {};

  return {
    identity: {
      fullName: `${profile.firstName} ${profile.lastName}`.trim() || "Your Name",
      contactLine: contactParts.join(" | "),
      linksLine: linkParts.length > 0 ? linkParts.join("  |  ") : undefined,
    },
    summary: profile.cvData?.summary ?? "",
    skills,
    experience,
    projects,
    education,
  };
}

function buildPlaceholderCV(name: string): CVSourceData {
  return {
    identity: {
      fullName: name,
      contactLine: "Set up your profile to generate a real CV",
    },
    summary:
      "Run `npm run seed:profile` then edit your UserProfile + UserCVData in Prisma Studio to populate this CV. This is placeholder text.",
    skills: {},
    experience: [],
    projects: [],
    education: [],
  };
}