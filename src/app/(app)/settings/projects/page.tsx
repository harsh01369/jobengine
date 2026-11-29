import Link from "next/link";
import { FolderGit2, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { parseList } from "@/lib/sql-arrays";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Projects the cover letter generator and CV tailoring read from. Replace seed
            placeholders with your real work before applying.
          </p>
        </div>
        <Link href="/settings/projects/new" className={buttonVariants({ className: "shrink-0" })}>
          <Plus size={14} /> New project
        </Link>
      </header>

      {projects.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500 mb-3 light:bg-zinc-100">
            <FolderGit2 size={20} />
          </div>
          <p className="text-zinc-400">No projects yet.</p>
          <p className="text-xs text-zinc-600 mt-1 light:text-zinc-400">
            Add at least one before generating cover letters.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {projects.map((p) => (
            <Card key={p.id} as="article" hover className="p-4 flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-400 light:bg-zinc-100">
                <FolderGit2 size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/settings/projects/${p.id}`}
                  className="font-semibold text-zinc-100 hover:text-emerald-400 transition-colors light:text-zinc-900 light:hover:text-emerald-600"
                >
                  {p.name}
                </Link>
                <p className="text-sm text-zinc-400 mt-0.5">{p.tagline}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {parseList(p.technologies).slice(0, 6).map((tech) => (
                    <Badge key={tech} tone="neutral">
                      {tech}
                    </Badge>
                  ))}
                  {parseList(p.technologies).length === 0 && (
                    <span className="text-xs text-zinc-600 light:text-zinc-400">no technologies set</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href={`/settings/projects/${p.id}`}
                  className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors light:text-zinc-500 light:hover:text-zinc-800"
                >
                  Edit
                </Link>
                <DeleteProjectButton projectId={p.id} projectName={p.name} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
