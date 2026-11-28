"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { extractText, getDocumentProxy } from "unpdf";
import { prisma } from "@/lib/db";
import { serializeJson } from "@/lib/sql-arrays";
import { clearConfigCache } from "@/lib/config/loader";
import {
  strField,
  ensureActiveProfileId,
  experienceItemSchema,
  educationItemSchema,
  cvImportIdentitySchema,
} from "@/lib/settings/shared";
import { extractCVFromText, type ExtractedCV } from "@/lib/cv/extract";
import type { ActionResult } from "@/lib/settings/actions";

export interface ExtractState {
  ok: boolean;
  error?: string;
  rawText?: string;
  data?: ExtractedCV;
  version: number;
}

async function pdfToText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const pdf = await getDocumentProxy(buf);
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

export async function extractCvAction(
  prev: ExtractState | null,
  form: FormData,
): Promise<ExtractState> {
  const nextVersion = (prev?.version ?? 0) + 1;
  const file = form.get("file");
  let rawText = "";

  try {
    if (file instanceof File && file.size > 0) {
      if (file.type && file.type !== "application/pdf" && !file.name?.toLowerCase().endsWith(".pdf")) {
        return {
          ok: false,
          error: "Only PDF files are supported for upload. Paste your CV as text instead.",
          version: nextVersion,
        };
      }
      rawText = await pdfToText(file);
    } else {
      rawText = strField(form, "rawText");
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Couldn't read that PDF: ${err.message}` : "Couldn't read that PDF.",
      version: nextVersion,
    };
  }

  if (!rawText.trim()) {
    return { ok: false, error: "Upload a PDF or paste your CV text first.", version: nextVersion };
  }

  const result = await extractCVFromText(rawText);
  if (!result.ok) {
    return { ok: false, error: result.error, rawText: result.rawText, version: nextVersion };
  }
  return { ok: true, data: result.data, version: nextVersion };
}

const skillSectionsSchema = z.record(z.string(), z.string());

export async function confirmCvImportAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  try {
    const userId = await ensureActiveProfileId();

    const identityParsed = cvImportIdentitySchema.safeParse({
      firstName: strField(form, "firstName"),
      lastName: strField(form, "lastName"),
      email: strField(form, "email"),
      phone: strField(form, "phone") || null,
      location: strField(form, "location") || null,
      portfolioUrl: strField(form, "portfolioUrl") || null,
      githubUrl: strField(form, "githubUrl") || null,
      linkedinUrl: strField(form, "linkedinUrl") || null,
    });
    if (!identityParsed.success) {
      return { ok: false, message: identityParsed.error.issues[0]?.message ?? "Invalid profile fields" };
    }

    const summary = strField(form, "summary");
    if (!summary) {
      return { ok: false, message: "Summary is required." };
    }

    let experience: z.infer<typeof experienceItemSchema>[];
    try {
      experience = z.array(experienceItemSchema).parse(JSON.parse(strField(form, "experience")));
    } catch {
      return {
        ok: false,
        message: "Experience must be a JSON array of {title, company, dates, location, bullets[]}.",
      };
    }

    let education: z.infer<typeof educationItemSchema>[];
    try {
      education = z.array(educationItemSchema).parse(JSON.parse(strField(form, "education")));
    } catch {
      return { ok: false, message: "Education must be a JSON array of {degree, institution, dates, detail}." };
    }

    let skillSections: Record<string, string>;
    try {
      skillSections = skillSectionsSchema.parse(JSON.parse(strField(form, "skillSections")));
    } catch {
      return {
        ok: false,
        message: 'Skill sections must be a JSON object like {"Languages": "TypeScript, Python"}.',
      };
    }

    await prisma.userProfile.update({ where: { id: userId }, data: identityParsed.data });

    await prisma.userCVData.upsert({
      where: { userId },
      create: {
        userId,
        summary,
        experience: JSON.stringify(experience),
        education: JSON.stringify(education),
        skillSections: serializeJson(skillSections) ?? "{}",
      },
      update: {
        summary,
        experience: JSON.stringify(experience),
        education: JSON.stringify(education),
        skillSections: serializeJson(skillSections) ?? "{}",
      },
    });

    clearConfigCache();
    revalidatePath("/settings");
    revalidatePath("/settings/cv");
    revalidatePath("/", "layout");

    return { ok: true, message: "CV imported. Review Settings > Projects next, cover letters need at least one real project." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Import failed" };
  }
}
