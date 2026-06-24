import Link from "next/link";
import { prisma } from "@/lib/db";
import { parseList } from "@/lib/sql-arrays";
import { checkProfileReadiness } from "@/lib/config/readiness";

export const dynamic = "force-dynamic";

export default async function SettingsOverviewPage() {
  const profile = await prisma.userProfile
    .findFirst({
      orderBy: { createdAt: "asc" },
      include: { projects: true, cvData: true },
    })
    .catch(() => null);

  const readiness = await checkProfileReadiness().catch(() => ({
    ready: false,
    reasons: ["Could not reach the database. Check DATABASE_URL in .env."],
  }));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Settings overview</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Tune what JobEngine matches against. Every change clears the scoring cache so the next
          discover run uses the new values.
        </p>
      </header>

      <section
        className={`rounded-xl border p-4 ${
          readiness.ready
            ? "border-emerald-900 bg-emerald-950/30"
            : "border-amber-900 bg-amber-950/30"
        }`}
      >
        <h2 className="font-semibold text-sm">
          {readiness.ready ? "Profile is ready for real applications" : "Profile needs more work"}
        </h2>
        {!readiness.ready && (
          <ul className="mt-2 text-sm text-amber-200/90 space-y-1 list-disc pl-5">
            {readiness.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {readiness.ready && (
          <p className="text-sm text-emerald-200/90 mt-1">
            You can use Auto-apply and Generate cover letter on opportunity cards.
          </p>
        )}
      </section>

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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Snapshot title="Profile" href="/settings/profile">
            <Row label="Name" value={`${profile.firstName} ${profile.lastName}`} />
            <Row label="Email" value={profile.email} />
            <Row label="Location" value={profile.location ?? "—"} />
          </Snapshot>

          <Snapshot title="Targets" href="/settings/targets">
            <Row label="Titles" value={`${parseList(profile.targetTitles).length} configured`} />
            <Row label="Regions" value={`${parseList(profile.targetRegions).length} configured`} />
            <Row label="Excluded" value={`${parseList(profile.excludedRegions).length} configured`} />
          </Snapshot>

          <Snapshot title="Skills" href="/settings/skills">
            <Row label="Core" value={`${parseList(profile.coreSkills).length} skills`} />
            <Row label="Strong" value={`${parseList(profile.strongSkills).length} skills`} />
            <Row label="Avoid" value={`${parseList(profile.avoidSkills).length} skills`} />
          </Snapshot>

          <Snapshot title="Dealbreakers" href="/settings/dealbreakers">
            <Row label="Reject levels" value={`${parseList(profile.rejectLevels).length} terms`} />
            <Row
              label="Reject experience"
              value={`${parseList(profile.rejectExperience).length} terms`}
            />
            <Row
              label="Dealbreakers"
              value={`${parseList(profile.dealbreakers).length} terms`}
            />
          </Snapshot>

          <Snapshot title="Projects" href="/settings/projects">
            <Row label="Count" value={`${profile.projects.length} projects`} />
          </Snapshot>

          <Snapshot title="CV data" href="/settings/cv">
            <Row label="Status" value={profile.cvData ? "Configured" : "Not set"} />
          </Snapshot>
        </div>
      )}
    </div>
  );
}

function Snapshot({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block rounded-xl border border-zinc-800 bg-zinc-900 p-5 hover:border-emerald-500/40 transition-colors"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">{title}</h3>
        <span className="text-xs text-zinc-500">Edit →</span>
      </div>
      <dl className="space-y-1">{children}</dl>
    </Link>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-xs">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-zinc-200 truncate ml-2">{value}</dd>
    </div>
  );
}