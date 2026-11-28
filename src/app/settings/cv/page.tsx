import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { saveCV } from "@/lib/settings/actions";
import { FormShell, TextArea } from "../_components/form-shell";

export const dynamic = "force-dynamic";

const EXAMPLE_EXPERIENCE = [
  {
    title: "Software Engineer",
    company: "Company Name",
    dates: "YYYY-MM - Present",
    location: "City, Country",
    bullets: [
      "Replace with a real bullet describing what you shipped, the stack, and the outcome",
      "Each bullet should contain one concrete technology and one quantifiable result",
    ],
  },
];

const EXAMPLE_EDUCATION = [
  {
    degree: "BSc Computer Science",
    institution: "Your University",
    dates: "YYYY - YYYY",
    detail: "GPA 3.5 or honors info here",
  },
];

const EXAMPLE_SKILLS = {
  Languages: "TypeScript, JavaScript, Python",
  Frontend: "React, Next.js, Tailwind CSS",
  Backend: "Node.js, Express, REST APIs",
  Databases: "PostgreSQL, MongoDB",
  Tools: "Git, Docker, Vercel",
};

export default async function CVPage() {
  const profile = await prisma.userProfile
    .findFirst({
      orderBy: { createdAt: "asc" },
      include: { cvData: true },
    })
    .catch(() => null);

  if (!profile) {
    return (
      <div className="rounded-xl border border-amber-900 bg-amber-950/30 p-5 text-sm">
        Run <code className="text-amber-300">npm run seed:profile</code> first.
      </div>
    );
  }

  const cvData = profile.cvData;
  const experienceDefault = cvData?.experience ?? JSON.stringify(EXAMPLE_EXPERIENCE, null, 2);
  const educationDefault = cvData?.education ?? JSON.stringify(EXAMPLE_EDUCATION, null, 2);
  const skillsDefault = cvData?.skillSections ?? JSON.stringify(EXAMPLE_SKILLS, null, 2);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-emerald-900/40 bg-emerald-950/10 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
          <Sparkles size={15} />
        </span>
        <p className="text-sm text-zinc-400 flex-1">
          Have a CV already? Upload the PDF and AI fills in everything below for you to review.
        </p>
        <Link
          href="/settings/cv/import"
          className="flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-sm font-medium hover:bg-emerald-400 transition-colors"
        >
          Import from PDF <ArrowRight size={13} />
        </Link>
      </div>

    <FormShell
      title="CV data"
      description="Used by the tailored CV PDF download. Edit directly here, or use Import from PDF above to draft it from an existing CV."
      action={saveCV}
    >
      <TextArea
        label="Summary"
        name="summary"
        defaultValue={cvData?.summary ?? ""}
        required
        rows={4}
        hint="One paragraph at the top of your CV. Three to four sentences. Lead with your strongest signal."
      />

      <TextArea
        label="Experience (JSON array)"
        name="experience"
        defaultValue={prettyJson(experienceDefault)}
        rows={14}
        hint='[{ "title", "company", "companyNote"?, "dates", "location"?, "bullets": ["...", "..."] }, ...]'
      />

      <TextArea
        label="Education (JSON array)"
        name="education"
        defaultValue={prettyJson(educationDefault)}
        rows={8}
        hint='[{ "degree", "institution", "dates", "detail"? }, ...]'
      />

      <TextArea
        label="Skill sections (JSON object)"
        name="skillSections"
        defaultValue={prettyJson(skillsDefault)}
        rows={8}
        hint='{ "Languages": "TypeScript, Python", "Frontend": "React, Tailwind", ... }'
      />
    </FormShell>
    </div>
  );
}

// Best-effort pretty-print so the textarea is readable on first load.
function prettyJson(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}