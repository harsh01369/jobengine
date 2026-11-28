import { Briefcase, Sparkles, Send, Search, SlidersHorizontal, ArrowRight } from "lucide-react";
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
      <header className="mb-10 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-emerald-500 shadow-[0_0_24px_-4px_rgba(16,185,129,0.6)] flex items-center justify-center shrink-0">
          <span className="text-zinc-950 font-bold text-lg">J</span>
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">JobEngine</h1>
          <p className="text-zinc-400 text-sm mt-0.5">
            Open-source job search OS. 39+ boards aggregated, AI-scored against your profile.
          </p>
        </div>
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
          <StatCard icon={Briefcase} label="Total opportunities" value={stats.total} />
          <StatCard icon={Sparkles} label="New (unreviewed)" value={stats.newCount} accent />
          <StatCard icon={Send} label="Applications sent" value={stats.applied} />
        </div>
      )}

      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="font-semibold mb-3">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ActionLink
            href="/opportunities"
            icon={Search}
            title="Browse opportunities"
            subtitle="Filter, sort, and review scored jobs"
          />
          <ActionLink
            href="/settings"
            icon={SlidersHorizontal}
            title="Tune your profile"
            subtitle="Update skills, salary, regions, dealbreakers"
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
            accent ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-800 text-zinc-500"
          }`}
        >
          <Icon size={14} />
        </span>
      </div>
      <p className="text-3xl font-bold tabular-nums">{value.toLocaleString()}</p>
    </div>
  );
}

function ActionLink({
  href,
  icon: Icon,
  title,
  subtitle,
}: {
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  subtitle: string;
}) {
  return (
    <a
      href={href}
      className="group flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 hover:border-emerald-500/40 transition-colors"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400 group-hover:bg-emerald-500/15 group-hover:text-emerald-400 transition-colors">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-zinc-100">{title}</p>
        <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>
      </div>
      <ArrowRight
        size={14}
        className="text-zinc-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0"
      />
    </a>
  );
}
