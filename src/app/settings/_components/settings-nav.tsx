"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/settings", label: "Overview" },
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/targets", label: "Targets" },
  { href: "/settings/skills", label: "Skills" },
  { href: "/settings/dealbreakers", label: "Dealbreakers" },
  { href: "/settings/projects", label: "Projects" },
  { href: "/settings/cv", label: "CV data" },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6 border-b border-zinc-800">
      <ul className="flex flex-wrap gap-1 -mb-px">
        {links.map((l) => {
          const active = pathname === l.href || (l.href !== "/settings" && pathname.startsWith(l.href));
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                className={`inline-block px-3 py-2 text-sm border-b-2 transition-colors ${
                  active
                    ? "border-emerald-500 text-emerald-400"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}