import Link from "next/link";
import { Briefcase, Sparkles, Send, Search, SlidersHorizontal, ArrowRight, MapPin } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { ScoreBadge } from "@/components/ui/score-badge";

export const dynamic = "force-dynamic";

async function getStats() {
  const [total, newCount, applied, byType, topMatches] = await Promise.all([
    prisma.opportunity.count(),
    prisma.opportunity.count({ where: { status: "NEW" } }),
    prisma.application.count(),
    prisma.opportunity.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
    prisma.opportunity.findMany({
      where: { status: { in: ["NEW", "REVIEWED", "APPROVED"] } },
      orderBy: { score: "desc" },
      take: 5,
    }),
  ]);

  return { total, newCount, applied, byType, topMatches };
}

export default async function DashboardPage() {
  const stats = await getStats().catch(() => null);

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto">
      <header className="mb-10 flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-emerald-300 to-emerald-500 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4),0_0_28px_-4px_rgba(16,185,129,0.65)] flex items-center justify-center shrink-0">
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
        <Card className="p-6">
          <h2 className="font-semibold mb-2">First-time setup</h2>
          <p className="text-sm text-zinc-400 mb-4">
            The database isn&apos;t reachable yet. Set <code className="text-emerald-400">DATABASE_URL</code> in
            <code className="text-emerald-400"> .env</code>, then run:
          </p>
          <pre className="bg-black/40 border border-white/[0.06] rounded-lg p-3 text-xs overflow-x-auto font-mono">
            <code>{`npm run db:push       # create tables\nnpm run seed:profile  # seed default profile\nnpm run discover      # fetch first batch of jobs`}</code>
          </pre>
        </Card>
      ) : stats.total === 0 ? (
        <Card className="p-10 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-emerald-400/20 to-emerald-500/5 text-emerald-400 mb-4">
            <Search size={24} />
          </div>
          <h2 className="text-lg font-semibold mb-1.5">No opportunities fetched yet</h2>
          <p className="text-sm text-zinc-500 mb-5 max-w-sm mx-auto">
            Run the discovery pipeline to pull jobs from 39+ boards and score them against your
            profile.
          </p>
          <pre className="inline-block bg-black/40 border border-white/[0.06] rounded-lg px-4 py-2.5 text-xs font-mono text-left">
            <code>npm run discover</code>
          </pre>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <StatCard icon={Briefcase} label="Total opportunities" value={stats.total} />
            <StatCard icon={Sparkles} label="New (unreviewed)" value={stats.newCount} accent />
            <StatCard icon={Send} label="Applications sent" value={stats.applied} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            <Card className="lg:col-span-2 p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-sm">Top matches</h2>
                <Link
                  href="/opportunities"
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-emerald-400 transition-colors"
                >
                  View all <ArrowRight size={11} />
                </Link>
              </div>
              <div className="space-y-1">
                {stats.topMatches.map((opp) => (
                  <Link
                    key={opp.id}
                    href="/opportunities"
                    className="flex items-center gap-3 rounded-lg px-2.5 py-2 -mx-2.5 hover:bg-white/[0.04] transition-colors group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-100 truncate group-hover:text-emerald-400 transition-colors">
                        {opp.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate flex items-center gap-1 mt-0.5">
                        {opp.company}
                        <span className="text-zinc-700">·</span>
                        <MapPin size={10} /> {opp.location ?? "Remote"}
                      </p>
                    </div>
                    <ScoreBadge score={opp.score} size="sm" />
                  </Link>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-semibold text-sm mb-3">By type</h2>
              <div className="space-y-2.5">
                {stats.byType.map((t) => {
                  const pct = stats.total > 0 ? Math.round((t._count._all / stats.total) * 100) : 0;
                  return (
                    <div key={t.type}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-zinc-400">{t.type === "JOB" ? "Jobs" : "Freelance"}</span>
                        <span className="text-zinc-500 tabular-nums">{t._count._all}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}

      <Card className="p-6">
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
      </Card>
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
    <Card className="p-5" hover>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
            accent
              ? "bg-gradient-to-b from-emerald-400/30 to-emerald-500/10 text-emerald-400"
              : "bg-white/[0.06] text-zinc-500"
          }`}
        >
          <Icon size={14} />
        </span>
      </div>
      <p className="text-3xl font-bold tabular-nums tracking-tight">{value.toLocaleString()}</p>
    </Card>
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
    <Card as="a" href={href} hover className="group flex items-center gap-3 px-4 py-3 bg-black/20">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-400 group-hover:bg-emerald-500/15 group-hover:text-emerald-400 transition-colors">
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
    </Card>
  );
}
