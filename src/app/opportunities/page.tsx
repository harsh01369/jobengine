import { Inbox, MapPin, Radio } from "lucide-react";
import { prisma } from "@/lib/db";
import { OpportunityActions } from "./opportunity-actions";

export const dynamic = "force-dynamic";

async function getOpportunities() {
  return prisma.opportunity.findMany({
    where: { status: { in: ["NEW", "REVIEWED", "APPROVED"] } },
    orderBy: [{ score: "desc" }, { fetchedAt: "desc" }],
    take: 100,
  });
}

export default async function OpportunitiesPage() {
  const opportunities = await getOpportunities().catch(() => []);

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Opportunities</h1>
          <p className="text-sm text-zinc-500 mt-1">
            {opportunities.length} active. Sorted by score.
          </p>
        </div>
      </header>

      {opportunities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-zinc-600 mb-3">
            <Inbox size={20} />
          </div>
          <p className="text-zinc-400 mb-3">No opportunities yet.</p>
          <p className="text-xs text-zinc-600">
            Run <code className="text-emerald-400">npm run discover</code> to fetch the first batch.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {opportunities.map((opp) => (
            <article
              key={opp.id}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-zinc-100 truncate">{opp.title}</h2>
                  <p className="text-sm text-zinc-400 truncate mt-0.5">{opp.company}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-500">
                    <span className="flex items-center gap-1">
                      <MapPin size={11} /> {opp.location ?? "Remote"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Radio size={11} /> {opp.source}
                    </span>
                  </div>
                  {opp.salary && (
                    <p className="text-xs text-emerald-400 mt-1.5 font-medium">{opp.salary}</p>
                  )}
                </div>
                <ScoreBadge score={opp.score} />
              </div>
              <OpportunityActions opportunityId={opp.id} applyUrl={opp.url} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const tier =
    pct >= 80
      ? { ring: "ring-emerald-500/40", bg: "bg-emerald-500/10", text: "text-emerald-400" }
      : pct >= 50
        ? { ring: "ring-amber-500/40", bg: "bg-amber-500/10", text: "text-amber-400" }
        : { ring: "ring-zinc-700", bg: "bg-zinc-800", text: "text-zinc-400" };

  return (
    <div
      className={`shrink-0 flex flex-col items-center justify-center h-14 w-14 rounded-full ring-1 ${tier.ring} ${tier.bg}`}
    >
      <span className={`text-lg font-bold tabular-nums leading-none ${tier.text}`}>{pct}</span>
      <span className="text-[9px] text-zinc-500 leading-none mt-0.5">score</span>
    </div>
  );
}
