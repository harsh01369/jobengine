import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { saveTargets, type ActionResult } from "@/lib/settings/actions";
import { parseList } from "@/lib/sql-arrays";
import { Checkbox, ListInput } from "@/app/(app)/settings/_components/form-shell";
import { WizardForm } from "../wizard-form";

export const dynamic = "force-dynamic";

async function saveAndContinue(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  "use server";
  const result = await saveTargets(prev, form);
  if (result.ok) redirect("/onboarding/project");
  return result;
}

export default async function OnboardingTargetsPage() {
  const profile = await prisma.userProfile.findFirst({ orderBy: { createdAt: "asc" } });

  return (
    <WizardForm
      title="What are you looking for?"
      description="Used to prioritize and filter the jobs JobEngine finds."
      action={saveAndContinue}
      backHref="/onboarding/skills"
    >
      <ListInput
        label="Preferred titles"
        name="targetTitles"
        defaultValue={parseList(profile?.targetTitles)}
        hint="Titles you want. Examples: full stack engineer, backend developer, founding engineer."
      />
      <div className="space-y-3 rounded-lg border border-zinc-800 p-4 light:border-zinc-200">
        <Checkbox
          label="I prefer remote roles"
          name="remotePreferred"
          defaultChecked={profile?.remotePreferred}
        />
        <Checkbox
          label="I am willing to relocate"
          name="willingToRelocate"
          defaultChecked={profile?.willingToRelocate}
        />
      </div>
      {/* saveTargets sets these unconditionally too, preserve what's already there */}
      <input type="hidden" name="targetRegions" value={parseList(profile?.targetRegions).join("\n")} />
      <input type="hidden" name="excludedRegions" value={parseList(profile?.excludedRegions).join("\n")} />
      <input type="hidden" name="salaryByCurrency" value={profile?.salaryByCurrency ?? ""} />
    </WizardForm>
  );
}
