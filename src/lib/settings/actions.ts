"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { serializeList, serializeJson } from "@/lib/sql-arrays";
import { clearConfigCache } from "@/lib/config/loader";

export interface ActionResult {
  ok: boolean;
  message: string;
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

async function ensureActiveProfileId(): Promise<string> {
  const row = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!row) {
    throw new Error(
      "No UserProfile yet. Run `npm run seed:profile` once to bootstrap the active profile.",
    );
  }
  return row.id;
}

function listFromTextarea(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function strField(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function optStrField(form: FormData, key: string): string | null {
  const v = strField(form, key);
  return v.length > 0 ? v : null;
}

function intField(form: FormData, key: string): number | null {
  const v = strField(form, key);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
}

function commit(message = "Saved."): ActionResult {
  clearConfigCache();
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: true, message };
}

// ---------------------------------------------------------------
// IDENTITY (/settings/profile)
// ---------------------------------------------------------------

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(80),
  lastName: z.string().min(1, "Last name is required").max(80),
  email: z.string().email("Enter a valid email"),
  phone: z.string().max(40).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  portfolioUrl: z.string().url().or(z.literal("")).optional().nullable(),
  githubUrl: z.string().url().or(z.literal("")).optional().nullable(),
  linkedinUrl: z.string().url().or(z.literal("")).optional().nullable(),
  degreeTitle: z.string().max(120).optional().nullable(),
  university: z.string().max(160).optional().nullable(),
  graduationYear: z.number().int().min(1950).max(2100).nullable().optional(),
  gpa: z.string().max(40).optional().nullable(),
});

export async function saveProfile(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const id = await ensureActiveProfileId();
    const parsed = profileSchema.safeParse({
      firstName: strField(form, "firstName"),
      lastName: strField(form, "lastName"),
      email: strField(form, "email"),
      phone: optStrField(form, "phone"),
      location: optStrField(form, "location"),
      portfolioUrl: optStrField(form, "portfolioUrl"),
      githubUrl: optStrField(form, "githubUrl"),
      linkedinUrl: optStrField(form, "linkedinUrl"),
      degreeTitle: optStrField(form, "degreeTitle"),
      university: optStrField(form, "university"),
      graduationYear: intField(form, "graduationYear"),
      gpa: optStrField(form, "gpa"),
    });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
    }
    await prisma.userProfile.update({ where: { id }, data: parsed.data });
    return commit("Profile saved.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Save failed" };
  }
}

// ---------------------------------------------------------------
// TARGETS (/settings/targets)
// ---------------------------------------------------------------

const salaryMapSchema = z.record(
  z.string(),
  z.object({ min: z.number().nonnegative(), max: z.number().nonnegative() }),
);

export async function saveTargets(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const id = await ensureActiveProfileId();
    const targetTitles = listFromTextarea(form.get("targetTitles"));
    const targetRegions = listFromTextarea(form.get("targetRegions"));
    const excludedRegions = listFromTextarea(form.get("excludedRegions"));
    const remotePreferred = form.get("remotePreferred") === "on";
    const willingToRelocate = form.get("willingToRelocate") === "on";

    let salary: Record<string, { min: number; max: number }> = {};
    const salaryRaw = strField(form, "salaryByCurrency");
    if (salaryRaw) {
      try {
        salary = salaryMapSchema.parse(JSON.parse(salaryRaw));
      } catch {
        return {
          ok: false,
          message:
            'Salary JSON is invalid. Use the format {"USD": {"min": 50000, "max": 150000}}.',
        };
      }
    }

    await prisma.userProfile.update({
      where: { id },
      data: {
        targetTitles: serializeList(targetTitles),
        targetRegions: serializeList(targetRegions),
        excludedRegions: serializeList(excludedRegions),
        remotePreferred,
        willingToRelocate,
        salaryByCurrency: serializeJson(salary),
      },
    });
    return commit("Targets saved.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Save failed" };
  }
}

// ---------------------------------------------------------------
// SKILLS (/settings/skills)
// ---------------------------------------------------------------

export async function saveSkills(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const id = await ensureActiveProfileId();
    await prisma.userProfile.update({
      where: { id },
      data: {
        coreSkills: serializeList(listFromTextarea(form.get("coreSkills"))),
        strongSkills: serializeList(listFromTextarea(form.get("strongSkills"))),
        aiSkills: serializeList(listFromTextarea(form.get("aiSkills"))),
        bonusSkills: serializeList(listFromTextarea(form.get("bonusSkills"))),
        avoidSkills: serializeList(listFromTextarea(form.get("avoidSkills"))),
      },
    });
    return commit("Skills saved.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Save failed" };
  }
}

// ---------------------------------------------------------------
// DEALBREAKERS (/settings/dealbreakers)
// ---------------------------------------------------------------

export async function saveDealbreakers(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  try {
    const id = await ensureActiveProfileId();
    await prisma.userProfile.update({
      where: { id },
      data: {
        rejectLevels: serializeList(listFromTextarea(form.get("rejectLevels"))),
        softRejectLevels: serializeList(listFromTextarea(form.get("softRejectLevels"))),
        rejectExperience: serializeList(listFromTextarea(form.get("rejectExperience"))),
        nonDevTitles: serializeList(listFromTextarea(form.get("nonDevTitles"))),
        dealbreakers: serializeList(listFromTextarea(form.get("dealbreakers"))),
        blacklistedCompanies: serializeList(listFromTextarea(form.get("blacklistedCompanies"))),
        workAuthRestrictions: serializeList(listFromTextarea(form.get("workAuthRestrictions"))),
        startupSignals: serializeList(listFromTextarea(form.get("startupSignals"))),
      },
    });
    return commit("Dealbreakers saved.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Save failed" };
  }
}

// ---------------------------------------------------------------
// PROJECTS (/settings/projects)
// ---------------------------------------------------------------

const projectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(120),
  role: z.string().max(120).optional().nullable(),
  period: z.string().max(80).optional().nullable(),
  liveUrl: z.string().url().or(z.literal("")).optional().nullable(),
  githubUrl: z.string().url().or(z.literal("")).optional().nullable(),
  tagline: z.string().min(1, "Tagline is required").max(200),
  description: z.string().min(1, "Description is required"),
  order: z.number().int().min(0).default(0),
});

export async function createProject(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  try {
    const userId = await ensureActiveProfileId();
    const parsed = projectSchema.safeParse({
      name: strField(form, "name"),
      role: optStrField(form, "role"),
      period: optStrField(form, "period"),
      liveUrl: optStrField(form, "liveUrl"),
      githubUrl: optStrField(form, "githubUrl"),
      tagline: strField(form, "tagline"),
      description: strField(form, "description"),
      order: intField(form, "order") ?? 0,
    });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
    }

    const technologies = listFromTextarea(form.get("technologies"));
    const domains = listFromTextarea(form.get("domains"));
    const highlights = listFromTextarea(form.get("highlights"));
    const metricsRaw = strField(form, "metrics");
    let metrics: { label: string; value: string }[] | null = null;
    if (metricsRaw) {
      try {
        const parsedMetrics = JSON.parse(metricsRaw);
        if (Array.isArray(parsedMetrics)) metrics = parsedMetrics;
      } catch {
        return { ok: false, message: "Metrics must be a JSON array of {label, value} objects." };
      }
    }

    await prisma.userProject.create({
      data: {
        userId,
        ...parsed.data,
        technologies: serializeList(technologies),
        domains: serializeList(domains),
        highlights: serializeList(highlights),
        metrics: serializeJson(metrics),
      },
    });
    revalidatePath("/settings/projects");
    return commit("Project created.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Create failed" };
  }
}

export async function updateProject(
  projectId: string,
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  try {
    const parsed = projectSchema.safeParse({
      name: strField(form, "name"),
      role: optStrField(form, "role"),
      period: optStrField(form, "period"),
      liveUrl: optStrField(form, "liveUrl"),
      githubUrl: optStrField(form, "githubUrl"),
      tagline: strField(form, "tagline"),
      description: strField(form, "description"),
      order: intField(form, "order") ?? 0,
    });
    if (!parsed.success) {
      return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
    }

    const technologies = listFromTextarea(form.get("technologies"));
    const domains = listFromTextarea(form.get("domains"));
    const highlights = listFromTextarea(form.get("highlights"));
    const metricsRaw = strField(form, "metrics");
    let metrics: { label: string; value: string }[] | null = null;
    if (metricsRaw) {
      try {
        const parsedMetrics = JSON.parse(metricsRaw);
        if (Array.isArray(parsedMetrics)) metrics = parsedMetrics;
      } catch {
        return { ok: false, message: "Metrics must be a JSON array of {label, value} objects." };
      }
    }

    await prisma.userProject.update({
      where: { id: projectId },
      data: {
        ...parsed.data,
        technologies: serializeList(technologies),
        domains: serializeList(domains),
        highlights: serializeList(highlights),
        metrics: serializeJson(metrics),
      },
    });
    revalidatePath("/settings/projects");
    return commit("Project updated.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Update failed" };
  }
}

export async function deleteProject(projectId: string): Promise<ActionResult> {
  try {
    await prisma.userProject.delete({ where: { id: projectId } });
    revalidatePath("/settings/projects");
    return commit("Project deleted.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Delete failed" };
  }
}

// ---------------------------------------------------------------
// CV DATA (/settings/cv)
// ---------------------------------------------------------------

const experienceItemSchema = z.object({
  title: z.string(),
  company: z.string(),
  companyNote: z.string().nullable().optional(),
  dates: z.string(),
  location: z.string().nullable().optional(),
  bullets: z.array(z.string()),
});

const educationItemSchema = z.object({
  degree: z.string(),
  institution: z.string(),
  dates: z.string(),
  detail: z.string().optional(),
});

export async function saveCV(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const userId = await ensureActiveProfileId();

    const summary = strField(form, "summary");
    if (!summary) return { ok: false, message: "Summary is required." };

    const experienceRaw = strField(form, "experience");
    const educationRaw = strField(form, "education");
    const skillSectionsRaw = strField(form, "skillSections");

    let experience: z.infer<typeof experienceItemSchema>[];
    try {
      const parsed = JSON.parse(experienceRaw);
      experience = z.array(experienceItemSchema).parse(parsed);
    } catch {
      return {
        ok: false,
        message:
          'Experience must be a JSON array of {title, company, dates, location, bullets[]}.',
      };
    }

    let education: z.infer<typeof educationItemSchema>[];
    try {
      const parsed = JSON.parse(educationRaw);
      education = z.array(educationItemSchema).parse(parsed);
    } catch {
      return { ok: false, message: "Education must be a JSON array of {degree, institution, dates, detail}." };
    }

    let skillSections: Record<string, string>;
    try {
      skillSections = JSON.parse(skillSectionsRaw);
    } catch {
      return { ok: false, message: 'Skill sections must be a JSON object like {"Languages": "TypeScript, Python"}.' };
    }

    await prisma.userCVData.upsert({
      where: { userId },
      create: {
        userId,
        summary,
        experience: JSON.stringify(experience),
        education: JSON.stringify(education),
        skillSections: JSON.stringify(skillSections),
      },
      update: {
        summary,
        experience: JSON.stringify(experience),
        education: JSON.stringify(education),
        skillSections: JSON.stringify(skillSections),
      },
    });
    return commit("CV saved.");
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Save failed" };
  }
}