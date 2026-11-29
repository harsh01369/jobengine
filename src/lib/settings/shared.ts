// Shared helpers and schemas used by both src/lib/settings/actions.ts and
// src/lib/cv/import-actions.ts. Lives outside those "use server" files
// because Next.js only allows a "use server" file to export async
// functions — a plain helper or a zod schema exported from one breaks the
// build.

import { z } from "zod";
import { prisma } from "@/lib/db";

export function strField(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function optStrField(form: FormData, key: string): string | null {
  const v = strField(form, key);
  return v.length > 0 ? v : null;
}

export function intField(form: FormData, key: string): number | null {
  const v = strField(form, key);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && Number.isInteger(n) ? n : null;
}

export function listFromTextarea(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function ensureActiveProfileId(): Promise<string> {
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

export const experienceItemSchema = z.object({
  title: z.string(),
  company: z.string(),
  companyNote: z.string().nullable().optional(),
  dates: z.string(),
  location: z.string().nullable().optional(),
  bullets: z.array(z.string()),
});

export const educationItemSchema = z.object({
  degree: z.string(),
  institution: z.string(),
  dates: z.string(),
  detail: z.string().optional(),
});

export const skillSectionsSchema = z.record(z.string(), z.string());

// Identity subset touched by CV import (Settings > Profile owns the rest:
// degree, university, work auth, etc. — import never overwrites those).
export const cvImportIdentitySchema = z.object({
  firstName: z.string().min(1, "First name is required").max(80),
  lastName: z.string().min(1, "Last name is required").max(80),
  email: z.string().email("Enter a valid email"),
  phone: z.string().max(40).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  portfolioUrl: z.string().url().or(z.literal("")).optional().nullable(),
  githubUrl: z.string().url().or(z.literal("")).optional().nullable(),
  linkedinUrl: z.string().url().or(z.literal("")).optional().nullable(),
});
