import { FileCheck2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";

export const dynamic = "force-dynamic";

async function getApplications() {
  return prisma.application.findMany({
    include: { opportunity: true },
    orderBy: { appliedAt: "desc" },
    take: 100,
  });
}

export default async function ApplicationsPage() {
  const applications = await getApplications().catch(() => []);

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto">
      <header className="mb-5">
        <h1 className="text-xl font-semibold tracking-tight">Applications</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{applications.length} total</p>
      </header>

      {applications.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 mb-3 light:bg-zinc-100">
            <FileCheck2 size={20} />
          </div>
          <p className="text-zinc-400">No applications recorded yet.</p>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 md:hidden">
            {applications.map((app) => (
              <Card key={app.id} className="min-w-0 overflow-hidden p-4">
                <p className="font-medium text-zinc-100 truncate light:text-zinc-900">{app.opportunity.title}</p>
                <p className="text-xs text-zinc-500 truncate mt-0.5">{app.opportunity.company}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 border-t border-zinc-800 pt-3 light:border-zinc-200">
                  <span>{app.method}</span>
                  <span className="tabular-nums">{new Date(app.appliedAt).toLocaleDateString()}</span>
                </div>
              </Card>
            ))}
          </div>

          <div className="hidden md:block">
            <Table>
              <Thead>
                <Th className="w-[60%]">Role</Th>
                <Th className="w-[20%]">Method</Th>
                <Th className="w-[20%]">Applied</Th>
              </Thead>
              <Tbody>
                {applications.map((app) => (
                  <Tr key={app.id}>
                    <Td className="overflow-hidden">
                      <p className="font-medium text-zinc-100 truncate light:text-zinc-900">
                        {app.opportunity.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{app.opportunity.company}</p>
                    </Td>
                    <Td className="text-zinc-400 truncate light:text-zinc-600">{app.method}</Td>
                    <Td className="text-zinc-500 truncate tabular-nums">
                      {new Date(app.appliedAt).toLocaleDateString()}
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
