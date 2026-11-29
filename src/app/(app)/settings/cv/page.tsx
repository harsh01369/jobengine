import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { saveCV } from "@/lib/settings/actions";
import { FormShell, TextArea, Segmented } from "../_components/form-shell";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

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
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-5 text-sm light:border-amber-200 light:bg-amber-50">
        Run <code className="text-amber-300 light:text-amber-700">npm run seed:profile</code> first.
      </div>
    );
  }

  const cvData = profile.cvData;
  const experienceDefault = cvData?.experience ?? JSON.stringify(EXAMPLE_EXPERIENCE, null, 2);
  const educationDefault = cvData?.education ?? JSON.stringify(EXAMPLE_EDUCATION, null, 2);
  const skillsDefault = cvData?.skillSections ?? JSON.stringify(EXAMPLE_SKILLS, null, 2);

  return (
    <div className="space-y-5">
      <Card className="flex items-center gap-3 bg-emerald-500/[0.04] border-emerald-500/20 px-4 py-3 light:bg-emerald-50 light:border-emerald-200">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 light:text-emerald-600">
          <Sparkles size={15} />
        </span>
        <p className="text-sm text-zinc-400 flex-1">
          Have a CV already? Upload the PDF and AI fills in everything below for you to review.
        </p>
        <Link href="/settings/cv/import" className={buttonVariants({ size: "sm", className: "shrink-0" })}>
          Import from PDF <ArrowRight size={13} />
        </Link>
      </Card>

    <FormShell
      title="CV data"
      description="Used by the tailored CV PDF download. Edit directly here, or use Import from PDF above to draft it from an existing CV."
      action={saveCV}
    >
      <Segmented
        label="PDF template"
        name="cvTemplate"
        defaultValue={cvData?.cvTemplate ?? "classic"}
        options={[
          { value: "classic", label: "Classic" },
          { value: "modern", label: "Modern" },
        ]}
        hint="Classic: plain black text, grey rules. Modern: accent-colored headings and header rule. Both are single-column and ATS-safe."
      />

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