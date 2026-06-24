"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface NavItem {
  href: string;
  label: string;
}

const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "",
    items: [{ href: "/", label: "Dashboard" }],
  },
  {
    title: "Pipeline",
    items: [
      { href: "/opportunities", label: "Opportunities" },
      { href: "/applications", label: "Applications" },
    ],
  },
  {
    title: "Configure",
    items: [{ href: "/settings", label: "Settings" }],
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
        className="lg:hidden fixed top-3 left-3 z-50 p-2 rounded-lg bg-zinc-900 border border-zinc-800"
        aria-label="Toggle navigation"
      >
        <span className="block w-5 h-5 text-zinc-300">{mobileOpen ? "×" : "≡"}</span>
      </button>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-30"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <nav
        className={`fixed top-0 left-0 h-full w-[220px] bg-zinc-900 border-r border-zinc-800 flex flex-col z-40 transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="px-5 py-5 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500 flex items-center justify-center">
              <span className="text-zinc-950 font-bold">J</span>
            </div>
            <div>
              <h1 className="text-sm font-bold leading-none">JobEngine</h1>
              <p className="text-[10px] text-zinc-500 mt-1 leading-none">Open Source</p>
            </div>
          </div>
        </div>

        <div className="flex-1 px-3 py-4 overflow-y-auto">
          {navSections.map((section, si) => (
            <div key={si} className={si > 0 ? "mt-5" : ""}>
              {section.title && (
                <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-3 mb-1.5">
                  {section.title}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-4 border-t border-zinc-800">
          {process.env.NEXT_PUBLIC_REPO_URL ? (
            <Link
              href={process.env.NEXT_PUBLIC_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Star on GitHub →
            </Link>
          ) : (
            <p className="text-[11px] text-zinc-600">JobEngine v0.1</p>
          )}
        </div>
      </nav>
    </>
  );
}