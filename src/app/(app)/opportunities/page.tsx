import { Inbox } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { ScoreBadge } from "@/components/ui/score-badge";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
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
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Opportunities</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {opportunities.length} active, sorted by score
          </p>
        </div>
      </header>

      {opportunities.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 mb-3 light:bg-zinc-100">
            <Inbox size={20} />
          </div>
          <p className="text-zinc-400 mb-3">No opportunities yet.</p>
          <p className="text-xs text-zinc-600 light:text-zinc-400">
            Run <code className="text-emerald-400 light:text-emerald-700">npm run discover</code> to fetch the
            first batch.
          </p>
        </Card>
      ) : (
        <>
          {/* Narrow screens: stacked cards. A fixed-width table truncates
              every column to a few illegible characters below ~700px, so
              this isn't a cosmetic alternative, it's the only readable
              layout at phone width. */}
          <div className="flex flex-col gap-3 md:hidden">
            {opportunities.map((opp) => (
              <Card key={opp.id} className="min-w-0 overflow-hidden p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-100 truncate light:text-zinc-900">{opp.title}</p>
                    <p className="text-xs text-zinc-500 truncate mt-0.5">{opp.company}</p>
                  </div>
                  <ScoreBadge score={opp.score} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  <div className="min-w-0">
                    <dt className="text-zinc-600 light:text-zinc-400">Location</dt>
                    <dd className="text-zinc-400 truncate light:text-zinc-600">{opp.location ?? "Remote"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-zinc-600 light:text-zinc-400">Source</dt>
                    <dd className="text-zinc-400 truncate light:text-zinc-600">{opp.source}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-zinc-600 light:text-zinc-400">Salary</dt>
                    <dd className="text-zinc-400 truncate light:text-zinc-600">{opp.salary ?? "-"}</dd>
                  </div>
                </dl>
                <div className="mt-3 border-t border-zinc-800 pt-3 light:border-zinc-200">
                  <OpportunityActions opportunityId={opp.id} applyUrl={opp.url} />
                </div>
              </Card>
            ))}
          </div>

          {/* md+ : the full data table */}
          <div className="hidden md:block">
            <Table>
              <Thead>
                <Th className="w-[32%]">Role</Th>
                <Th className="w-[16%]">Location</Th>
                <Th className="w-[13%]">Source</Th>
                <Th className="w-[13%]">Salary</Th>
                <Th className="w-[10%] text-right">Score</Th>
                <Th className="w-[160px]">Actions</Th>
              </Thead>
              <Tbody>
                {opportunities.map((opp) => (
                  <Tr key={opp.id}>
                    <Td className="overflow-hidden">
                      <p className="font-medium text-zinc-100 truncate light:text-zinc-900">{opp.title}</p>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{opp.company}</p>
                    </Td>
                    <Td className="text-zinc-400 truncate light:text-zinc-600" title={opp.location ?? "Remote"}>
                      {opp.location ?? "Remote"}
                    </Td>
                    <Td className="text-zinc-500 truncate" title={opp.source}>
                      {opp.source}
                    </Td>
                    <Td className="text-zinc-400 truncate light:text-zinc-600" title={opp.salary ?? "-"}>
                      {opp.salary ?? "-"}
                    </Td>
                    <Td className="text-right">
                      <span className="inline-flex justify-end">
                        <ScoreBadge score={opp.score} />
                      </span>
                    </Td>
                    <Td>
                      <OpportunityActions opportunityId={opp.id} applyUrl={opp.url} />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
