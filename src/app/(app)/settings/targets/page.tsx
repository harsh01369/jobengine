import { prisma } from "@/lib/db";
import { saveTargets } from "@/lib/settings/actions";
import { parseList, parseJson } from "@/lib/sql-arrays";
import { Checkbox, FormShell, ListInput, TextArea } from "../_components/form-shell";

export const dynamic = "force-dynamic";

export default async function TargetsPage() {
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

  const salaryDefault =
    parseJson<Record<string, { min: number; max: number }>>(profile.salaryByCurrency) ?? {};

  return (
    <FormShell
      title="Targets"
      description="What kinds of jobs JobEngine should keep and which to filter out by location."
      action={saveTargets}
    >
      <ListInput
        label="Preferred titles"
        name="targetTitles"
        defaultValue={parseList(profile.targetTitles)}
        hint="Titles JobEngine prioritises. Substring match (case-insensitive). Examples: full stack, react developer, founding engineer."
      />

      <ListInput
        label="Target regions"
        name="targetRegions"
        defaultValue={parseList(profile.targetRegions)}
        hint="Regions you want to work in (UK, US, Remote, EU, etc.). Used for soft preference; jobs from other regions still appear if remote."
      />

      <ListInput
        label="Excluded regions"
        name="excludedRegions"
        defaultValue={parseList(profile.excludedRegions)}
        hint="Hard reject. Any opportunity mentioning these regions is dropped. Useful if you cannot legally work somewhere."
      />

      <fieldset className="border border-zinc-800 rounded-lg p-4 space-y-3 light:border-zinc-200">
        <legend className="text-xs font-medium text-zinc-500 px-2">Remote preference</legend>
        <Checkbox
          label="I prefer remote roles"
          name="remotePreferred"
          defaultChecked={profile.remotePreferred}
        />
        <Checkbox
          label="I am willing to relocate"
          name="willingToRelocate"
          defaultChecked={profile.willingToRelocate}
        />
      </fieldset>

      <TextArea
        label="Salary by currency (JSON)"
        name="salaryByCurrency"
        defaultValue={JSON.stringify(salaryDefault, null, 2)}
        rows={6}
        hint='Per-currency min/max. Used by scoring and ATS forms. Format: {"USD": {"min": 50000, "max": 150000}, "GBP": {"min": 35000, "max": 90000}}'
      />
    </FormShell>
  );
}