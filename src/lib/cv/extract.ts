// Turns raw CV text (pasted, or pulled from an uploaded PDF) into the
// structured shape Settings > Profile and Settings > CV expect. The LLM
// only extracts what's actually in the text — it's told explicitly never
// to invent an employer, a date, or a skill that isn't there.

import { chat } from "@/lib/ai/groq";
import { buildCVExtractionPrompt } from "@/lib/ai/prompts";

export interface ExtractedExperience {
  title: string;
  company: string;
  companyNote: string;
  dates: string;
  location: string;
  bullets: string[];
}

export interface ExtractedEducation {
  degree: string;
  institution: string;
  dates: string;
  detail: string;
}

export interface ExtractedCV {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  summary: string;
  experience: ExtractedExperience[];
  education: ExtractedEducation[];
  skillSections: Record<string, string>;
}

export type ExtractResult =
  | { ok: true; data: ExtractedCV }
  | { ok: false; error: string; rawText: string };

function emptyExtractedCV(): ExtractedCV {
  return {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    location: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    summary: "",
    experience: [],
    education: [],
    skillSections: {},
  };
}

function coerceString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function coerceStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map(coerceString).filter(Boolean);
}

function coerceExperience(v: unknown): ExtractedExperience[] {
  if (!Array.isArray(v)) return [];
  return v.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      title: coerceString(row.title),
      company: coerceString(row.company),
      companyNote: coerceString(row.companyNote),
      dates: coerceString(row.dates),
      location: coerceString(row.location),
      bullets: coerceStringArray(row.bullets),
    };
  });
}

function coerceEducation(v: unknown): ExtractedEducation[] {
  if (!Array.isArray(v)) return [];
  return v.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      degree: coerceString(row.degree),
      institution: coerceString(row.institution),
      dates: coerceString(row.dates),
      detail: coerceString(row.detail),
    };
  });
}

function coerceSkillSections(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(v as Record<string, unknown>)) {
    if (Array.isArray(val)) {
      const joined = coerceStringArray(val).join(", ");
      if (joined) out[key] = joined;
    } else {
      const str = coerceString(val);
      if (str) out[key] = str;
    }
  }
  return out;
}

// The model sometimes wraps JSON in a markdown fence or adds a stray
// sentence before/after it. Pull out the first {...} block and parse that.
function extractJsonBlock(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model output");
  }
  return JSON.parse(text.slice(start, end + 1));
}

export async function extractCVFromText(rawText: string): Promise<ExtractResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: "No text to extract from.", rawText: "" };
  }

  const { system, user } = buildCVExtractionPrompt(trimmed);

  let modelOutput: string;
  try {
    modelOutput = await chat(system, user, { temperature: 0, maxTokens: 3500 });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `AI extraction failed: ${err.message}` : "AI extraction failed.",
      rawText: trimmed,
    };
  }

  let parsed: unknown;
  try {
    parsed = extractJsonBlock(modelOutput);
  } catch {
    return {
      ok: false,
      error:
        "The AI didn't return valid JSON. Use the pasted text below to fill in Settings > CV manually.",
      rawText: trimmed,
    };
  }

  const row = (parsed ?? {}) as Record<string, unknown>;
  const identity = (row.identity ?? {}) as Record<string, unknown>;
  const base = emptyExtractedCV();

  const data: ExtractedCV = {
    firstName: coerceString(identity.firstName) || base.firstName,
    lastName: coerceString(identity.lastName) || base.lastName,
    email: coerceString(identity.email) || base.email,
    phone: coerceString(identity.phone) || base.phone,
    location: coerceString(identity.location) || base.location,
    linkedinUrl: coerceString(identity.linkedinUrl) || base.linkedinUrl,
    githubUrl: coerceString(identity.githubUrl) || base.githubUrl,
    portfolioUrl: coerceString(identity.portfolioUrl) || base.portfolioUrl,
    summary: coerceString(row.summary),
    experience: coerceExperience(row.experience),
    education: coerceEducation(row.education),
    skillSections: coerceSkillSections(row.skillSections),
  };

  return { ok: true, data };
}
