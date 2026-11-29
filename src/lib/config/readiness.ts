// Detects whether the active UserProfile is still in seed-defaults state.
// Used to block destructive actions (auto-apply, cover letter generation,
// CV download for real applications) so a user doesn't accidentally submit
// "First Last <user@example.com>" to a real company.

import { prisma } from "@/lib/db";
import { parseList } from "@/lib/sql-arrays";

export interface ProfileReadiness {
  ready: boolean;
  reasons: string[];
}

const PLACEHOLDER_EMAILS = new Set([
  "user@example.com",
  "first.last@example.com",
  "you@example.com",
]);

const PLACEHOLDER_NAME_TOKENS = ["first last", "your name", "first name", "last name"];

const PLACEHOLDER_TEXT_FRAGMENTS = [
  "Replace this with",
  "Replace with your real",
  "Replace these bullets",
  "Replace with your own",
  "placeholder text",
  "Set up your profile",
];

export async function checkProfileReadiness(): Promise<ProfileReadiness> {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { createdAt: "asc" },
    include: { projects: true, cvData: true },
  });

  const reasons: string[] = [];

  if (!profile) {
    return {
      ready: false,
      reasons: ["No user profile yet. Run `npm run seed:profile` then fill in your details in Settings."],
    };
  }

  // Identity checks
  const fullName = `${profile.firstName} ${profile.lastName}`.trim().toLowerCase();
  const lastNameIsPlaceholder = profile.lastName.trim().toLowerCase() === "last";
  if (lastNameIsPlaceholder || PLACEHOLDER_NAME_TOKENS.some((token) => fullName.includes(token))) {
    reasons.push("Your name is still set to the seed placeholder. Update it in Settings > Profile.");
  }
  if (PLACEHOLDER_EMAILS.has(profile.email.toLowerCase())) {
    reasons.push("Your email is still the seed placeholder. Set a real email in Settings > Profile.");
  }

  // At least one project required (cover letter needs it)
  if (profile.projects.length === 0) {
    reasons.push("Add at least one project in Settings > Projects so cover letters have real work to reference.");
  } else {
    const placeholderProjects = profile.projects.filter((p) => {
      if (p.name.toLowerCase().includes("example project")) return true;
      if (containsPlaceholder(p.description)) return true;
      if (parseList(p.highlights).some(containsPlaceholder)) return true;
      return false;
    });
    if (placeholderProjects.length === profile.projects.length) {
      reasons.push(
        "Every project is still seed placeholder text. Replace at least one project's description and highlights with your real work.",
      );
    }
  }

  // CV data
  if (!profile.cvData) {
    reasons.push("No CV data yet. Add your summary, experience, and education in Settings > CV.");
  } else {
    if (containsPlaceholder(profile.cvData.summary)) {
      reasons.push("Your CV summary is still placeholder text. Update it in Settings > CV.");
    }
  }

  return { ready: reasons.length === 0, reasons };
}

function containsPlaceholder(text: string): boolean {
  if (!text) return true;
  const lower = text.toLowerCase();
  return PLACEHOLDER_TEXT_FRAGMENTS.some((frag) => lower.includes(frag.toLowerCase()));
}