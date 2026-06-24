import Link from "next/link";
import { prisma } from "@/lib/db";
import { parseList } from "@/lib/sql-arrays";
import { DeleteProjectButton } from "./_components/delete-button";

export const dynamic = "force-dynamic";

export default async function ProjectsListPage() {
  const projects = await prisma.userProject
    .findMany({
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    })
    .catch(() => []);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Projects the cover letter generator and CV tailoring read from. Replace seed
            placeholders with your real work before applying.
          </p>
        </div>
        <Link
          href="/settings/projects/new"
          className="px-3 py-2 rounded-lg bg-emerald-500 text-zinc-950 text-sm font-medium hover:bg-emerald-400"
        >
          + New project
        </Link>
      </header>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center">
          <p className="text-zinc-400">No projects yet.</p>
          <p className="text-xs text-zinc-600 mt-1">
            Add at least one before generating cover letters.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {projects.map((p) => (
            <article
              key={p.id}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <Link
                  href={`/settings/projects/${p.id}`}
                  className="font-semibold text-zinc-100 hover:text-emerald-400 transition-colors"
                >
                  {p.name}
                </Link>
                <p className="text-sm text-zinc-400 mt-0.5">{p.tagline}</p>
                <p className="text-xs text-zinc-600 mt-1">
                  {parseList(p.technologies).slice(0, 6).join(", ") || "no technologies set"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={`/settings/projects/${p.id}`}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Edit
                </Link>
                <DeleteProjectButton projectId={p.id} projectName={p.name} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}