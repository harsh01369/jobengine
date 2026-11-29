import { prisma } from "@/lib/db";
import { saveSkills } from "@/lib/settings/actions";
import { parseList } from "@/lib/sql-arrays";
import { FormShell, ListInput } from "../_components/form-shell";

export const dynamic = "force-dynamic";

export default async function SkillsPage() {
  const profile = await prisma.userProfile
    .findFirst({ orderBy: { createdAt: "asc" } })
    .catch(() => null);

  if (!profile) {
    return (
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-5 text-sm light:border-amber-200 light:bg-amber-50">
        Run <code className="text-amber-300 light:text-amber-700">npm run seed:profile</code> first.
      </div>
    );
  }

  return (
    <FormShell
      title="Skills"
      description="How JobEngine weighs skill matches when scoring. Core is +3, strong is +2, bonus is +1, AI is up to +10% bonus, avoid is a penalty."
      action={saveSkills}
    >
      <ListInput
        label="Core skills (+3 weight per match)"
        name="coreSkills"
        defaultValue={parseList(profile.coreSkills)}
        hint="The skills you most want in a job. Pick 6 to 12. Examples: React, TypeScript, Node.js, Python."
      />

      <ListInput
        label="Strong skills (+2 weight per match)"
        name="strongSkills"
        defaultValue={parseList(profile.strongSkills)}
        hint="Skills you have and use, but are not your primary focus. Examples: PostgreSQL, Docker, Tailwind."
      />

      <ListInput
        label="AI/ML skills (up to +10% bonus when JD mentions 3+)"
        name="aiSkills"
        defaultValue={parseList(profile.aiSkills)}
        hint="LLM, RAG, NLP, OpenAI, Anthropic, prompt engineering, etc. Boosts AI-focused job scores."
      />

      <ListInput
        label="Bonus skills (+1 weight per match)"
        name="bonusSkills"
        defaultValue={parseList(profile.bonusSkills)}
        hint="Nice-to-have skills. Examples: Stripe, Playwright, CI/CD, Vitest."
      />

      <ListInput
        label="Avoid skills (penalty)"
        name="avoidSkills"
        defaultValue={parseList(profile.avoidSkills)}
        hint="If a JD requires these, the job loses points. -0.3 if in title, -0.15 in first 200 chars. Examples: Java, Ruby, PHP."
      />
    </FormShell>
  );
}