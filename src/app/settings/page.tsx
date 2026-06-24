import { prisma } from "@/lib/db";
import { parseList } from "@/lib/sql-arrays";

export const dynamic = "force-dynamic";

function asList(value: string): string {
  const items = parseList(value);
  return items.length > 0 ? items.join(", ") : "—";
}

async function getProfile() {
  return prisma.userProfile.findFirst({ orderBy: { createdAt: "asc" } });
}

export default async function SettingsPage() {
  const profile = await getProfile().catch(() => null);

  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Tune what JobEngine matches against. Changes invalidate the scoring cache on save.
        </p>
      </header>

      {!profile ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="font-semibold mb-2">No profile yet</h2>
          <p className="text-sm text-zinc-400 mb-3">
            Seed a default profile to get started, then edit any field.
          </p>
          <pre className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs">
            <code>npm run seed:profile</code>
          </pre>
        </div>
      ) : (
        <div className="space-y-6">
          <Section title="Identity">
            <Field label="Name" value={`${profile.firstName} ${profile.lastName}`} />
            <Field label="Email" value={profile.email} />
            <Field label="Location" value={profile.location ?? "—"} />
            <Field label="Portfolio" value={profile.portfolioUrl ?? "—"} />
          </Section>

          <Section title="Targets">
            <Field label="Preferred titles" value={asList(profile.targetTitles)} />
            <Field label="Target regions" value={asList(profile.targetRegions)} />
            <Field label="Excluded regions" value={asList(profile.excludedRegions)} />
          </Section>

          <Section title="Skills">
            <Field label="Core" value={asList(profile.coreSkills)} />
            <Field label="Strong" value={asList(profile.strongSkills)} />
            <Field label="AI" value={asList(profile.aiSkills)} />
            <Field label="Avoid" value={asList(profile.avoidSkills)} />
          </Section>

          <Section title="Dealbreakers">
            <Field label="Reject levels" value={asList(profile.rejectLevels)} />
            <Field label="Reject experience" value={asList(profile.rejectExperience)} />
            <Field label="Dealbreakers" value={asList(profile.dealbreakers)} />
          </Section>

          <p className="text-xs text-zinc-600 pt-4 border-t border-zinc-800">
            Edit UI coming next. For now, update fields directly in the database (Prisma Studio: <code className="text-emerald-400">npm run db:studio</code>).
          </p>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="font-semibold text-sm uppercase tracking-wider text-zinc-400 mb-3">{title}</h2>
      <dl className="space-y-2">{children}</dl>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 text-sm">
      <dt className="w-40 shrink-0 text-zinc-500">{label}</dt>
      <dd className="flex-1 text-zinc-200 break-words">{value}</dd>
    </div>
  );
}