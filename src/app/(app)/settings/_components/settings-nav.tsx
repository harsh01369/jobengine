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
    <nav className="mb-6 -mx-1 overflow-x-auto border-b border-zinc-800 light:border-zinc-200">
      <ul className="flex gap-1 px-1">
        {links.map((l) => {
          const active = pathname === l.href || (l.href !== "/settings" && pathname.startsWith(l.href));
          const Icon = l.icon;
          return (
            <li key={l.href} className="shrink-0">
              <Link
                href={l.href}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? "border-emerald-400 text-zinc-100 light:border-emerald-500 light:text-zinc-900"
                    : "border-transparent text-zinc-500 hover:text-zinc-200 light:hover:text-zinc-800"
                }`}
              >
                <Icon size={14} />
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
