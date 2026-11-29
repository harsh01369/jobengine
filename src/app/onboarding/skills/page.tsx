import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { saveSkills, type ActionResult } from "@/lib/settings/actions";
import { parseList } from "@/lib/sql-arrays";
import { ListInput } from "@/app/(app)/settings/_components/form-shell";
import { WizardForm } from "../wizard-form";

export const dynamic = "force-dynamic";

async function saveAndContinue(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  "use server";
  const result = await saveSkills(prev, form);
  if (result.ok) redirect("/onboarding/targets");
  return result;
}

export default async function OnboardingSkillsPage() {
  const profile = await prisma.userProfile.findFirst({ orderBy: { createdAt: "asc" } });

  return (
    <WizardForm
      title="What are you good at?"
      description="Drives the scoring engine — core skills weigh the most when ranking jobs."
      action={saveAndContinue}
      backHref="/onboarding/profile"
    >
      <ListInput
        label="Core skills"
        name="coreSkills"
        defaultValue={parseList(profile?.coreSkills)}
        hint="Your strongest, most central skills. Examples: React, TypeScript, PostgreSQL."
      />
      <ListInput
        label="Strong skills"
        name="strongSkills"
        defaultValue={parseList(profile?.strongSkills)}
        hint="Solid but secondary skills."
      />
      {/* saveSkills sets all five skill fields unconditionally — carry the
          ones this simplified step doesn't ask about forward unchanged so
          revisiting onboarding later can't silently wipe them. */}
      <input type="hidden" name="aiSkills" value={parseList(profile?.aiSkills).join("\n")} />
      <input type="hidden" name="bonusSkills" value={parseList(profile?.bonusSkills).join("\n")} />
      <input type="hidden" name="avoidSkills" value={parseList(profile?.avoidSkills).join("\n")} />
    </WizardForm>
  );
}
