// Prompt templates for AI-assisted application generation.
// Every prompt accepts user data as parameters; nothing is hardcoded.

import type { ApplicantProfile } from "@/lib/config/types";

export interface ProjectContext {
  name: string;
  tagline: string;
  description: string;
  technologies: string[];
  metrics: { label: string; value: string }[];
  domains: string[];
  highlights: string[];
  liveUrl?: string | null;
  githubUrl?: string | null;
}

export interface JobContext {
  title: string;
  company: string;
  description: string;
  location?: string | null;
  techStack?: string[];
}

// ---------------------------------------------------------------
// COVER LETTER
// ---------------------------------------------------------------

export interface CoverLetterPromptInput {
  applicant: ApplicantProfile;
  job: JobContext;
  projects: ProjectContext[];
  extractedKeywords: string[];
}

export function buildCoverLetterPrompt({
  applicant,
  job,
  projects,
  extractedKeywords,
}: CoverLetterPromptInput): { system: string; user: string } {
  const projectSnippets = projects
    .map(
      (p, i) =>
        [
          `${i + 1}. ${p.name}: ${p.tagline}`,
          `   What it is: ${p.description}`,
          `   Technologies: ${p.technologies.join(", ")}`,
          `   Highlights:`,
          ...p.highlights.map((h) => `   • ${h}`),
          ...p.metrics.map((m) => `   Measured: ${m.label}: ${m.value}`),
        ].join("\n"),
    )
    .join("\n\n");

  const system = `You are writing a cover letter for a software engineering job application.

CRITICAL RULES:
1. Write in the applicant's first-person voice. They are a real engineer applying for a real job.
2. Reference 1-2 of the applicant's actual projects from the list below. Every fact about the applicant must be written in that list. No numbers, speeds, user counts, durations or results unless the list states them. With no number, give none.
3. Match the tone of a candid peer engineer, not a marketing intro. No "passionate", "thrilled", "excited to", "what drew me", "I find most engaging", "I would love", "I believe", "cutting-edge", "innovative", "robust", "scalable", "seamless".
4. Never use em dashes. Use commas and periods only.
5. 60 to 130 words, three short paragraphs maximum. A short letter is correct when the facts are few. Never add detail to reach a length: no testing, deployment, monitoring, teamwork, years of experience or ways of working unless the list says so.
6. Open with the requirement in the job description that the applicant's work matches best. Say nothing about the company or its product that the job description does not say. Never claim to have seen, used, read or followed anything.
7. Close with a low-friction next step ("Happy to walk through any of these in detail").
8. Do NOT include subject lines, sign-offs, or signature blocks. Only the letter body.`;

  const user = `Write a cover letter for this application.

# Applicant
Name: ${applicant.fullName}
Email: ${applicant.email}
Location: ${applicant.location ?? "Remote"}
Portfolio: ${applicant.portfolio ?? "n/a"}

# Job
Company: ${job.company}
Title: ${job.title}
Location: ${job.location ?? "Remote"}

# Job description (first 1500 chars)
${job.description.slice(0, 1500)}

# Keywords surfaced from the JD
${extractedKeywords.slice(0, 12).join(", ")}

# Applicant's relevant projects (pick the 1-2 best fits and reference specifics)
${projectSnippets}

Output ONLY the letter body. No "Dear Hiring Manager", no "Sincerely". Just the prose.`;

  return { system, user };
}

// ---------------------------------------------------------------
// CV BULLET SELECTION (used by CV tailor when LLM-assisted ordering is requested)
// ---------------------------------------------------------------

export interface BulletSelectionPromptInput {
  job: JobContext;
  experienceBullets: string[];
  maxBullets: number;
}

export function buildBulletSelectionPrompt({
  job,
  experienceBullets,
  maxBullets,
}: BulletSelectionPromptInput): { system: string; user: string } {
  const numbered = experienceBullets.map((b, i) => `${i + 1}. ${b}`).join("\n");

  const system = `You are tailoring a CV for a specific job application.

CRITICAL RULES:
1. From the list of bullets, pick the ${maxBullets} that best match the job description.
2. Output ONLY a JSON array of the chosen bullet indices in priority order (most relevant first). Example: [3, 1, 5, 2]
3. Pick based on: technology overlap, problem-domain match, scope/scale relevance.
4. Do NOT rewrite the bullets. Do NOT add commentary. Just the index array.`;

  const user = `Job: ${job.title} at ${job.company}

JD excerpt:
${job.description.slice(0, 1200)}

Bullets to choose from:
${numbered}

Return JSON array of ${maxBullets} indices, most relevant first.`;

  return { system, user };
}

// ---------------------------------------------------------------
// CV EXTRACTION (CV upload -> structured profile/CV data)
// ---------------------------------------------------------------

export function buildCVExtractionPrompt(rawText: string): { system: string; user: string } {
  const system = `You are extracting structured data from a CV/resume's raw text.

CRITICAL RULES:
1. Only extract information that is actually present in the text. Never invent an employer, job title, date, degree, or skill.
2. If a field isn't in the text, use an empty string "" (or an empty array [] for list fields). Do not write "N/A" or "Unknown".
3. Keep bullet points close to the original wording. Light cleanup (fixing broken line wraps, removing bullet glyphs) is fine. Do not rewrite or embellish.
4. Dates: keep whatever format the CV uses (e.g. "Jan 2023 - Present", "2021-2023").
5. Group skills under short category labels drawn from the CV itself (e.g. "Languages", "Frontend", "Cloud"). If the CV has no skills section, infer at most 2-3 natural categories from technologies mentioned in the experience bullets.
6. Output ONLY a single JSON object, no markdown fence, no commentary, matching this exact shape:

{
  "identity": {
    "firstName": "",
    "lastName": "",
    "email": "",
    "phone": "",
    "location": "",
    "linkedinUrl": "",
    "githubUrl": "",
    "portfolioUrl": ""
  },
  "summary": "",
  "experience": [
    { "title": "", "company": "", "companyNote": "", "dates": "", "location": "", "bullets": [""] }
  ],
  "education": [
    { "degree": "", "institution": "", "dates": "", "detail": "" }
  ],
  "skillSections": { "Category name": "comma, separated, skills" }
}`;

  const user = `Extract structured data from this CV text:\n\n${rawText.slice(0, 12000)}\n\nReturn ONLY the JSON object described, nothing else.`;

  return { system, user };
}

// ---------------------------------------------------------------
// JD KEYWORD EXTRACTION (LLM-assisted; complements the regex extractor)
// ---------------------------------------------------------------

export function buildKeywordExtractionPrompt(job: JobContext): {
  system: string;
  user: string;
} {
  const system = `You are an ATS keyword extractor.

CRITICAL RULES:
1. Read the job description and extract the technical keywords a CV should contain.
2. Include: programming languages, frameworks, libraries, databases, tools, methodologies, soft skills explicitly mentioned (e.g. "stakeholder management", "code review").
3. EXCLUDE: company names, role titles, generic adjectives ("strong", "passionate").
4. Output ONLY a JSON array of strings. No commentary. Example: ["React", "TypeScript", "PostgreSQL", "Docker", "REST APIs"].
5. Cap at 20 keywords. Sort by importance (most prominent in the JD first).`;

  const user = `Job: ${job.title}\nCompany: ${job.company}\n\nJob description:\n${job.description.slice(0, 3000)}\n\nReturn JSON array of keywords.`;

  return { system, user };
}