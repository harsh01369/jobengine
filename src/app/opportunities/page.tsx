import { Inbox, MapPin, Radio } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { ScoreBadge } from "@/components/ui/score-badge";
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
        <Card className="border-dashed p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.05] text-zinc-600 mb-3">
            <Inbox size={20} />
          </div>
          <p className="text-zinc-400 mb-3">No opportunities yet.</p>
          <p className="text-xs text-zinc-600">
            Run <code className="text-emerald-400">npm run discover</code> to fetch the first batch.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {opportunities.map((opp) => (
            <Card key={opp.id} as="article" hover className="p-4">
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
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
