"use client";

import { useEffect, useState } from "react";
import { Monitor, Sun, Moon } from "lucide-react";

type ThemeChoice = "system" | "light" | "dark";

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Monitor }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function apply(choice: ThemeChoice) {
  const root = document.documentElement;
  let light = choice === "light";
  if (choice === "system") {
    light = window.matchMedia("(prefers-color-scheme: light)").matches;
  }
  if (light) {
    root.setAttribute("data-theme", "light");
  } else {
    root.removeAttribute("data-theme");
  }
}

export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);

  useEffect(() => {
    const saved = (localStorage.getItem("jobengine-theme") as ThemeChoice | null) ?? "dark";
    setChoice(saved);
  }, []);

  function select(value: ThemeChoice) {
    setChoice(value);
    try {
      localStorage.setItem("jobengine-theme", value);
    } catch {
      // storage unavailable, theme just won't persist across reloads
    }
    apply(value);
  }

  // Avoid rendering a choice before we know the saved preference, to not
  // flash "dark" selected for a split second on a light-preferring visitor.
  if (choice === null) {
    return <div className="h-7 w-[84px]" aria-hidden="true" />;
  }

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="flex items-center rounded-md border border-zinc-800 bg-zinc-900/60 p-0.5 light:border-zinc-200 light:bg-zinc-100"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = choice === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            title={label}
            onClick={() => select(value)}
            className={`flex h-6 w-7 items-center justify-center rounded transition-colors ${
              active
                ? "bg-zinc-800 text-zinc-100 light:bg-white light:text-zinc-900 light:shadow-sm"
                : "text-zinc-500 hover:text-zinc-300 light:text-zinc-500 light:hover:text-zinc-700"
            }`}
          >
            <Icon size={12} strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}
