"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Star, ChevronRight } from "lucide-react";

const LABELS: Record<string, string> = {
  opportunities: "Opportunities",
  applications: "Applications",
  settings: "Settings",
  profile: "Profile",
  targets: "Targets",
  skills: "Skills",
  dealbreakers: "Dealbreakers",
  projects: "Projects",
  cv: "CV",
  new: "New",
  import: "Import",
};

export function Topbar({ repoUrl }: { repoUrl?: string }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments.length === 0 ? ["Dashboard"] : segments.map((s) => LABELS[s] ?? s);

  return (
    <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-zinc-800 bg-zinc-950/95 px-5 lg:px-8">
      <div className="flex items-center gap-1.5 text-sm text-zinc-500 pl-12 lg:pl-0">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={12} className="text-zinc-700" />}
            <span className={i === crumbs.length - 1 ? "font-medium text-zinc-200" : ""}>{c}</span>
          </span>
        ))}
      </div>

      {repoUrl ? (
        <Link
          href={repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center gap-1.5 text-xs text-zinc-500 transition-colors hover:text-emerald-400"
        >
          <Star size={13} /> Star on GitHub
        </Link>
      ) : (
        <span className="shrink-0 text-[11px] text-zinc-600">v0.1</span>
      )}
    </header>
  );
}
