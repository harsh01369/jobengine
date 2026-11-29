"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Briefcase, FileCheck2, Settings, Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "@/components/logo";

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

interface SidebarProps {
  userName?: string;
  userEmail?: string;
}

export function Sidebar({ userName, userEmail }: SidebarProps) {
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
        className="lg:hidden fixed top-3 left-3 z-50 p-2 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 light:bg-white light:border-zinc-200 light:text-zinc-600"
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
        className={`fixed top-0 left-0 h-full w-[220px] bg-zinc-950 border-r border-zinc-800 flex flex-col z-40 transition-transform duration-300 light:bg-white light:border-zinc-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="px-5 py-5 border-b border-zinc-800 light:border-zinc-200">
          <div className="flex items-center gap-2.5">
            <Logo size={20} />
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
                <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider px-3 mb-1.5 light:text-zinc-400">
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
                      className={`relative flex items-center gap-3 pl-3 pr-3 py-1.5 rounded-md text-sm font-medium transition-colors border-l-2 ${
                        active
                          ? "border-emerald-400 bg-zinc-900 text-zinc-100 light:border-emerald-500 light:bg-zinc-100 light:text-zinc-900"
                          : "border-transparent text-zinc-500 hover:bg-zinc-900/60 hover:text-zinc-200 light:text-zinc-500 light:hover:bg-zinc-100 light:hover:text-zinc-800"
                      }`}
                    >
                      <Icon size={15} strokeWidth={2} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="px-3 py-3 border-t border-zinc-800 light:border-zinc-200">
          {userName ? (
            <Link
              href="/settings/profile"
              className="flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-zinc-900 light:hover:bg-zinc-100"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[11px] font-medium text-zinc-300 light:bg-zinc-200 light:text-zinc-700">
                {userName
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-zinc-200 light:text-zinc-800">{userName}</p>
                {userEmail && <p className="truncate text-[10px] text-zinc-500">{userEmail}</p>}
              </div>
            </Link>
          ) : (
            <p className="px-2 text-[11px] text-zinc-600 light:text-zinc-400">No profile set up yet</p>
          )}
        </div>
      </nav>
    </>
  );
}
