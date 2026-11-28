"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Briefcase, FileCheck2, Settings, Menu, X, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Pipeline",
    items: [
      { href: "/opportunities", label: "Opportunities", icon: Briefcase },
      { href: "/applications", label: "Applications", icon: FileCheck2 },
    ],
  },
  {
    title: "Configure",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        className="lg:hidden fixed top-3 left-3 z-50 p-2 rounded-lg bg-white/[0.06] backdrop-blur-xl border border-white/[0.1] text-zinc-300"
        aria-label="Toggle navigation"
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-30"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <nav
        className={`fixed top-0 left-0 h-full w-[220px] bg-zinc-950/60 backdrop-blur-xl border-r border-white/[0.06] flex flex-col z-40 transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="px-5 py-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-lg bg-gradient-to-b from-emerald-300 to-emerald-500 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4),0_0_20px_-2px_rgba(16,185,129,0.65)] flex items-center justify-center">
              <span className="text-zinc-950 font-bold">J</span>
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-none tracking-tight">JobEngine</h1>
              <p className="text-[10px] text-zinc-500 mt-1 leading-none">Open Source</p>
            </div>
          </div>
        </div>

        <div className="flex-1 px-3 py-4 overflow-y-auto">
          {navSections.map((section, si) => (
            <div key={si} className={si > 0 ? "mt-5" : ""}>
              {section.title && (
                <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider px-3 mb-1.5">
                  {section.title}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-emerald-500/[0.08] text-emerald-400"
                          : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                      )}
                      <Icon size={16} strokeWidth={2} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-4 border-t border-white/[0.06]">
          {process.env.NEXT_PUBLIC_REPO_URL ? (
            <Link
              href={process.env.NEXT_PUBLIC_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-emerald-400 transition-colors"
            >
              <Star size={12} /> Star on GitHub
            </Link>
          ) : (
            <p className="text-[11px] text-zinc-600">JobEngine v0.1</p>
          )}
        </div>
      </nav>
    </>
  );
}
