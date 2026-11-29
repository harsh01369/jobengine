"use client";

import { usePathname } from "next/navigation";
import { Check } from "lucide-react";

const STEPS = [
  { href: "/onboarding/profile", label: "Profile" },
  { href: "/onboarding/skills", label: "Skills" },
  { href: "/onboarding/targets", label: "Targets" },
  { href: "/onboarding/project", label: "Project" },
  { href: "/onboarding/cv", label: "CV" },
];

export function OnboardingStepper() {
  const pathname = usePathname();
  const activeIndex = STEPS.findIndex((s) => pathname.startsWith(s.href));
  if (activeIndex === -1) return null;

  return (
    <div className="border-b border-zinc-800 bg-zinc-900/40 px-6 py-3 light:border-zinc-200 light:bg-zinc-50">
      <div className="mx-auto flex max-w-2xl items-center gap-1.5">
        {STEPS.map((step, i) => {
          const done = i < activeIndex;
          const active = i === activeIndex;
          return (
            <div key={step.href} className="flex flex-1 items-center gap-1.5 last:flex-none">
              <div className="flex items-center gap-1.5">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                    done
                      ? "bg-emerald-500 text-zinc-950"
                      : active
                        ? "border border-emerald-400 text-emerald-400 light:border-emerald-500 light:text-emerald-600"
                        : "border border-zinc-700 text-zinc-600 light:border-zinc-300 light:text-zinc-400"
                  }`}
                >
                  {done ? <Check size={11} /> : i + 1}
                </span>
                <span
                  className={`text-xs font-medium ${
                    active ? "text-zinc-100 light:text-zinc-900" : "text-zinc-500"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {i < STEPS.length - 1 && <div className="h-px flex-1 bg-zinc-800 light:bg-zinc-200" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
