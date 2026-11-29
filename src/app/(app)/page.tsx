import Link from "next/link";
import { Briefcase, Sparkles, Send, Search, SlidersHorizontal, ArrowRight, MapPin, Wand2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { ScoreBadge } from "@/components/ui/score-badge";
import { buttonVariants } from "@/components/ui/button";
import { checkProfileReadiness } from "@/lib/config/readiness";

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
  const readiness = await checkProfileReadiness().catch(() => null);

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto">
      <header className="mb-8">
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-zinc-500 text-sm mt-0.5">
          39+ boards aggregated, scored against your profile.
        </p>
      </header>

      {readiness && !readiness.ready && (
        <Card className="mb-6 flex items-center gap-4 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 light:text-emerald-600">
            <Wand2 size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-100 light:text-zinc-900">Finish setting up your profile</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Auto-apply and cover letters are blocked until this is done, so you can&apos;t
              accidentally send placeholder data to a real company.
            </p>
          </div>
          <Link href="/onboarding" className={buttonVariants({ size: "sm", className: "shrink-0" })}>
            Finish setup <ArrowRight size={13} />
          </Link>
        </Card>
      )}

      {!stats ? (
        <Card className="p-6">
          <h2 className="font-semibold mb-2 light:text-zinc-900">First-time setup</h2>
          <p className="text-sm text-zinc-400 mb-4">
            The database isn&apos;t reachable yet. Set{" "}
            <code className="text-emerald-400 light:text-emerald-700">DATABASE_URL</code> in
            <code className="text-emerald-400 light:text-emerald-700"> .env</code>, then run:
          </p>
          <pre className="bg-black/40 border border-zinc-800 rounded-lg p-3 text-xs overflow-x-auto font-mono light:bg-zinc-100 light:border-zinc-200">
            <code>{`npm run db:push       # create tables\nnpm run seed:profile  # seed default profile\nnpm run discover      # fetch first batch of jobs`}</code>
          </pre>
        </Card>
      ) : stats.total === 0 ? (
        <Card className="p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-emerald-400 mb-4 light:bg-zinc-100 light:text-emerald-600">
            <Search size={20} />
          </div>
          <h2 className="text-lg font-semibold mb-1.5 light:text-zinc-900">No opportunities fetched yet</h2>
          <p className="text-sm text-zinc-500 mb-5 max-w-sm mx-auto">
            Run the discovery pipeline to pull jobs from 39+ boards and score them against your
            profile.
          </p>
          <pre className="inline-block bg-black/40 border border-zinc-800 rounded-lg px-4 py-2.5 text-xs font-mono text-left light:bg-zinc-100 light:border-zinc-200">
            <code>npm run discover</code>
          </pre>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-3 border border-zinc-800 rounded-lg mb-6 overflow-hidden light:border-zinc-200">
            <StatCell icon={Briefcase} label="Total opportunities" value={stats.total} />
            <StatCell icon={Sparkles} label="New (unreviewed)" value={stats.newCount} accent />
            <StatCell icon={Send} label="Applications sent" value={stats.applied} last />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            <Card className="lg:col-span-2 p-0 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 light:border-zinc-200">
                <h2 className="text-sm font-medium text-zinc-300 light:text-zinc-700">Top matches</h2>
                <Link
                  href="/opportunities"
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-emerald-400 transition-colors light:hover:text-emerald-600"
                >
                  View all <ArrowRight size={11} />
                </Link>
              </div>
              <div>
                {stats.topMatches.map((opp) => (
                  <Link
                    key={opp.id}
                    href="/opportunities"
                    className="flex items-center gap-3 px-4 py-2.5 border-b border-zinc-800 last:border-0 hover:bg-zinc-900/70 transition-colors group light:border-zinc-200 light:hover:bg-zinc-50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-100 truncate group-hover:text-emerald-400 transition-colors light:text-zinc-900 light:group-hover:text-emerald-600">
                        {opp.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate flex items-center gap-1 mt-0.5">
                        {opp.company}
                        <span className="text-zinc-700 light:text-zinc-300">·</span>
                        <MapPin size={10} /> {opp.location ?? "Remote"}
                      </p>
                    </div>
                    <ScoreBadge score={opp.score} size="sm" />
                  </Link>
                ))}
              </div>
            </Card>

            <Card className="p-4">
              <h2 className="text-sm font-medium text-zinc-300 mb-3 light:text-zinc-700">By type</h2>
              <div className="space-y-2.5">
                {stats.byType.map((t) => {
                  const pct = stats.total > 0 ? Math.round((t._count._all / stats.total) * 100) : 0;
                  return (
                    <div key={t.type}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-zinc-400">{t.type === "JOB" ? "Jobs" : "Freelance"}</span>
                        <span className="text-zinc-500 tabular-nums">{t._count._all}</span>
                      </div>
                      <div className="h-1 rounded-full bg-zinc-800 overflow-hidden light:bg-zinc-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}

      <Card className="p-4">
        <h2 className="text-sm font-medium text-zinc-300 mb-3 light:text-zinc-700">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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

function StatCell({
  icon: Icon,
  label,
  value,
  accent,
  last,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: number;
  accent?: boolean;
  last?: boolean;
}) {
  return (
    <div className={`p-4 ${last ? "" : "border-r border-zinc-800 light:border-zinc-200"}`}>
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon size={13} className={accent ? "text-emerald-400 light:text-emerald-600" : "text-zinc-500"} />
        <p className="text-xs text-zinc-500">{label}</p>
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight text-zinc-100 light:text-zinc-900">
        {value.toLocaleString()}
      </p>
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
    <Link
      href={href}
      className="group flex items-center gap-3 px-3 py-2.5 rounded-md border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 transition-colors light:border-zinc-200 light:hover:border-zinc-300 light:hover:bg-zinc-50"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-400 group-hover:text-emerald-400 transition-colors light:bg-zinc-100 light:group-hover:text-emerald-600">
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-zinc-100 light:text-zinc-900">{title}</p>
        <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>
      </div>
      <ArrowRight
        size={14}
        className="text-zinc-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0 light:text-zinc-400 light:group-hover:text-emerald-600"
      />
    </Link>
  );
}
