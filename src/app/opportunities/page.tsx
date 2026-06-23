import { prisma } from "@/lib/db";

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
          <h1 className="text-2xl font-bold">Opportunities</h1>
          <p className="text-sm text-zinc-500 mt-1">
            {opportunities.length} active. Sorted by score.
          </p>
        </div>
      </header>

      {opportunities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center">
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
                  <p className="text-sm text-zinc-400 truncate">
                    {opp.company} · {opp.location ?? "Remote"} · {opp.source}
                  </p>
                  {opp.salary && (
                    <p className="text-xs text-emerald-400 mt-1">{opp.salary}</p>
                  )}
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="text-2xl font-bold text-emerald-400">
                    {Math.round(opp.score * 100)}
                  </span>
                  <a
                    href={opp.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-zinc-500 hover:text-zinc-300 mt-1"
                  >
                    View →
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}