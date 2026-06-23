import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

async function getStats() {
  const [total, newCount, applied, byType] = await Promise.all([
    prisma.opportunity.count(),
    prisma.opportunity.count({ where: { status: "NEW" } }),
    prisma.application.count(),
    prisma.opportunity.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
  ]);

  return { total, newCount, applied, byType };
}

export default async function DashboardPage() {
  const stats = await getStats().catch(() => null);

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto">
      <header className="mb-10">
        <h1 className="text-3xl font-bold mb-2">JobEngine</h1>
        <p className="text-zinc-400">
          Open-source job search OS. 39+ boards aggregated, AI-scored against your profile.
        </p>
      </header>

      {!stats ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="font-semibold mb-2">First-time setup</h2>
          <p className="text-sm text-zinc-400 mb-4">
            The database isn&apos;t reachable yet. Set <code className="text-emerald-400">DATABASE_URL</code> in
            <code className="text-emerald-400"> .env</code>, then run:
          </p>
          <pre className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs overflow-x-auto">
            <code>{`npm run db:push       # create tables\nnpm run seed:profile  # seed default profile\nnpm run discover      # fetch first batch of jobs`}</code>
          </pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <StatCard label="Total opportunities" value={stats.total} />
          <StatCard label="New (unreviewed)" value={stats.newCount} />
          <StatCard label="Applications sent" value={stats.applied} />
        </div>
      )}

      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="font-semibold mb-3">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ActionLink
            href="/opportunities"
            title="Browse opportunities"
            subtitle="Filter, sort, and review scored jobs"
          />
          <ActionLink
            href="/settings"
            title="Tune your profile"
            subtitle="Update skills, salary, regions, dealbreakers"
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">{label}</p>
      <p className="text-3xl font-bold">{value.toLocaleString()}</p>
    </div>
  );
}

function ActionLink({
  href,
  title,
  subtitle,
}: {
  href: string;
  title: string;
  subtitle: string;
}) {
  return (
    <a
      href={href}
      className="block rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 hover:border-emerald-500/40 transition-colors"
    >
      <p className="font-medium text-zinc-100">{title}</p>
      <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>
    </a>
  );
}