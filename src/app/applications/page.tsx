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
        <h1 className="text-2xl font-bold">Applications</h1>
        <p className="text-sm text-zinc-500 mt-1">{applications.length} total</p>
      </header>

      {applications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center">
          <p className="text-zinc-400">No applications recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {applications.map((app) => (
            <div
              key={app.id}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 flex items-center justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold truncate">{app.opportunity.title}</p>
                <p className="text-sm text-zinc-400 truncate">
                  {app.opportunity.company} · applied via {app.method}
                </p>
              </div>
              <span className="text-xs text-zinc-500 ml-3">
                {new Date(app.appliedAt).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}