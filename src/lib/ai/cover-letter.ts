// Cover letter service. Loads the applicant profile + relevant projects
// from the database, asks Groq to compose the letter using the prompts in
// src/lib/ai/prompts.ts, and returns the generated text.

import Groq from "groq-sdk";
import { prisma } from "@/lib/db";
import { getActiveApplicantProfile, getActiveScoringConfig } from "@/lib/config/loader";
import { analyzeJD } from "@/lib/cv/keyword-extractor";
import { parseList, parseJson } from "@/lib/sql-arrays";
import { buildCoverLetterPrompt, type ProjectContext, type JobContext } from "./prompts";
import { removeUnsupportedSentences } from "./grounding";
import { checkAgainstFacts } from "./verify-letter";

export interface GeneratedCoverLetter {
  text: string;
  selectedProjects: { id: string; name: string }[];
  matchedKeywords: string[];
  // sentences dropped because nothing in the profile or the job description supports them
  removedSentences: string[];
  model: string;
}

const MODEL = "openai/gpt-oss-120b";
const MAX_PROJECTS_USED = 2;

export async function generateCoverLetter(opportunityId: string): Promise<GeneratedCoverLetter> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not set. Add it to .env to enable cover letter generation.");
  }

  const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
  if (!opportunity) throw new Error("Opportunity not found");

  const [applicant, config, profile] = await Promise.all([
    getActiveApplicantProfile(),
    getActiveScoringConfig(),
    prisma.userProfile.findFirst({
      orderBy: { createdAt: "asc" },
      include: { projects: { orderBy: { order: "asc" } } },
    }),
  ]);

  const job: JobContext = {
    title: opportunity.title,
    company: opportunity.company,
    description: opportunity.description,
    location: opportunity.location,
    techStack: parseList(opportunity.techStack),
  };

  const analysis = opportunity.description ? analyzeJD(opportunity.description, config) : null;
  const extractedKeywords = analysis ? analysis.keywords.map((k) => k.keyword) : [];

  const allProjects: ProjectContext[] = (profile?.projects ?? []).map((p) => ({
    name: p.name,
    tagline: p.tagline,
    description: p.description,
    technologies: parseList(p.technologies),
    metrics: parseJson<{ label: string; value: string }[]>(p.metrics) ?? [],
    domains: parseList(p.domains),
    highlights: parseList(p.highlights),
    liveUrl: p.liveUrl,
    githubUrl: p.githubUrl,
  }));

  const ranked = rankProjectsForJob(allProjects, job, extractedKeywords);
  const selectedProjects = ranked.slice(0, MAX_PROJECTS_USED);

  if (selectedProjects.length === 0) {
    throw new Error(
      "No projects found. Add at least one UserProject in Prisma Studio before generating a cover letter.",
    );
  }

  const { system, user } = buildCoverLetterPrompt({
    applicant,
    job,
    projects: selectedProjects,
    extractedKeywords,
  });

  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    // MODEL is a reasoning model: it spends an unpredictable share of
    // max_tokens on internal reasoning before emitting any visible content,
    // so this needs real headroom above the ~150-200 word letter itself
    // (600 was fine for a direct-output model, it isn't here).
    max_tokens: 2000,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const draft = completion.choices[0]?.message?.content?.trim();
  if (!draft) throw new Error("LLM returned empty response");

  // The prompt asks for facts only. Neither check below relies on the writer listening:
  // fixed rules first, then a separate request that compares sentences with the facts.
  const ruled = removeUnsupportedSentences(draft, user);
  if (!ruled.text) throw new Error("The draft had no sentence your profile supports. Try again.");
  const checked = await checkAgainstFacts(groq, MODEL, ruled.text, user);
  const { text } = checked;
  const removed = [...ruled.removed, ...checked.removed];
  if (!text) throw new Error("The draft had no sentence your profile supports. Try again.");

  const selectedIds = (profile?.projects ?? [])
    .filter((p) => selectedProjects.some((sp) => sp.name === p.name))
    .map((p) => ({ id: p.id, name: p.name }));

  return {
    text,
    selectedProjects: selectedIds,
    matchedKeywords: analysis?.matchedUserSkills ?? [],
    removedSentences: removed,
    model: MODEL,
  };
}

function rankProjectsForJob(
  projects: ProjectContext[],
  job: JobContext,
  keywords: string[],
): ProjectContext[] {
  if (projects.length === 0) return [];

  const jobText = `${job.title} ${job.description}`.toLowerCase();
  const keywordSet = new Set(keywords.map((k) => k.toLowerCase()));

  const score = (p: ProjectContext): number => {
    let s = 0;
    for (const tech of p.technologies) {
      if (keywordSet.has(tech.toLowerCase())) s += 3;
    }
    for (const domain of p.domains) {
      if (jobText.includes(domain.toLowerCase())) s += 2;
    }
    for (const highlight of p.highlights) {
      const lower = highlight.toLowerCase();
      for (const k of keywordSet) {
        if (lower.includes(k)) s += 1;
      }
    }
    return s;
  };

  return [...projects].sort((a, b) => score(b) - score(a));
}