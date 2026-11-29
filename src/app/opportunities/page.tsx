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
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 mb-3">
            <Inbox size={20} />
          </div>
          <p className="text-zinc-400 mb-3">No opportunities yet.</p>
          <p className="text-xs text-zinc-600">
            Run <code className="text-emerald-400">npm run discover</code> to fetch the first batch.
          </p>
        </Card>
      ) : (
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
                  <p className="font-medium text-zinc-100 truncate">{opp.title}</p>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">{opp.company}</p>
                </Td>
                <Td className="text-zinc-400 truncate" title={opp.location ?? "Remote"}>
                  {opp.location ?? "Remote"}
                </Td>
                <Td className="text-zinc-500 truncate" title={opp.source}>
                  {opp.source}
                </Td>
                <Td className="text-zinc-400 truncate" title={opp.salary ?? "—"}>
                  {opp.salary ?? "—"}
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
      )}
    </div>
  );
}
