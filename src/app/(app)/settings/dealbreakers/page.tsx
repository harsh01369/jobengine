import { prisma } from "@/lib/db";
import { saveDealbreakers } from "@/lib/settings/actions";
import { parseList } from "@/lib/sql-arrays";
import { FormShell, ListInput } from "../_components/form-shell";

export const dynamic = "force-dynamic";

export default async function DealbreakersPage() {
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
      title="Dealbreakers"
      description="Hard rejects. Any opportunity hitting these gets a zero score and never shows up."
      action={saveDealbreakers}
    >
      <ListInput
        label="Reject levels (hard)"
        name="rejectLevels"
        defaultValue={parseList(profile.rejectLevels)}
        hint="If a title contains any of these, the job is rejected. Examples: principal, staff, director, head of, VP, manager."
      />

      <ListInput
        label="Soft reject levels (reject unless startup signals present)"
        name="softRejectLevels"
        defaultValue={parseList(profile.softRejectLevels)}
        hint="Senior-ish titles that are OK at early-stage startups. Examples: senior, lead. Penalty applied at startups, full reject elsewhere."
      />

      <ListInput
        label="Reject experience"
        name="rejectExperience"
        defaultValue={parseList(profile.rejectExperience)}
        hint="Years-of-experience phrases that auto-reject the job. Examples: 6+ years, 8+ years, 10+ years."
      />

      <ListInput
        label="Non-dev titles to penalise"
        name="nonDevTitles"
        defaultValue={parseList(profile.nonDevTitles)}
        hint="Title keywords that signal a non-engineering role. Examples: marketing, sales, recruiter, graphic designer."
      />

      <ListInput
        label="Dealbreakers"
        name="dealbreakers"
        defaultValue={parseList(profile.dealbreakers)}
        hint="Phrases anywhere in the JD that disqualify it. Examples: on-site only, security clearance, unpaid."
      />

      <ListInput
        label="Blacklisted companies"
        name="blacklistedCompanies"
        defaultValue={parseList(profile.blacklistedCompanies)}
        hint="Known resume-harvest or low-quality employers. Substring match. Examples: synergisticit, smoothstack."
      />

      <ListInput
        label="Work-auth restrictions"
        name="workAuthRestrictions"
        defaultValue={parseList(profile.workAuthRestrictions)}
        hint="Phrases that signal restricted visa/citizenship requirements you cannot meet. Examples: us citizens only, no visa sponsorship."
      />

      <ListInput
        label="Startup signals"
        name="startupSignals"
        defaultValue={parseList(profile.startupSignals)}
        hint="Phrases that mark a JD as early-stage. 2+ matches soften the senior-title penalty. Examples: seed, series a, y combinator, equity, small team."
      />
    </FormShell>
  );
}