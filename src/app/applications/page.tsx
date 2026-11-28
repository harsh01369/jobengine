import { FileCheck2, Calendar, Send } from "lucide-react";
import { prisma } from "@/lib/db";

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
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
        <p className="text-sm text-zinc-500 mt-1">{applications.length} total</p>
      </header>

      {applications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-zinc-600 mb-3">
            <FileCheck2 size={20} />
          </div>
          <p className="text-zinc-400">No applications recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {applications.map((app) => (
            <div
              key={app.id}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Send size={14} />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{app.opportunity.title}</p>
                  <p className="text-sm text-zinc-400 truncate">
                    {app.opportunity.company} · applied via {app.method}
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 text-xs text-zinc-500 shrink-0">
                <Calendar size={12} />
                {new Date(app.appliedAt).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
