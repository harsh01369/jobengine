"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  User,
  Target,
  Zap,
  ShieldAlert,
  FolderGit2,
  FileText,
} from "lucide-react";

const links = [
  { href: "/settings", label: "Overview", icon: LayoutGrid },
  { href: "/settings/profile", label: "Profile", icon: User },
  { href: "/settings/targets", label: "Targets", icon: Target },
  { href: "/settings/skills", label: "Skills", icon: Zap },
  { href: "/settings/dealbreakers", label: "Dealbreakers", icon: ShieldAlert },
  { href: "/settings/projects", label: "Projects", icon: FolderGit2 },
  { href: "/settings/cv", label: "CV data", icon: FileText },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6 -mx-1 overflow-x-auto">
      <ul className="flex gap-1 px-1 pb-1">
        {links.map((l) => {
          const active = pathname === l.href || (l.href !== "/settings" && pathname.startsWith(l.href));
          const Icon = l.icon;
          return (
            <li key={l.href} className="shrink-0">
              <Link
                href={l.href}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 border border-transparent"
                }`}
              >
                <Icon size={14} />
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="h-px bg-white/[0.06] mt-1" />
    </nav>
  );
}
