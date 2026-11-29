"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles, ArrowRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

type DiscoverState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "ok"; inserted: number; sources: number }
  | { kind: "error"; message: string };

export default function OnboardingDonePage() {
  const [state, setState] = useState<DiscoverState>({ kind: "idle" });

  async function runDiscover() {
    setState({ kind: "running" });
    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = await res.json();
      if (!res.ok) {
        setState({ kind: "error", message: body.error ?? "Discovery failed" });
        return;
      }
      setState({ kind: "ok", inserted: body.inserted, sources: body.sources });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Failed" });
    }
  }

  return (
    <div className="text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 light:text-emerald-600">
        <CheckCircle2 size={22} />
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">You&apos;re set up</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
        Fetch your first batch of jobs now, or head straight to the dashboard and run it later.
        It takes 20-30 seconds across all 43 sources.
      </p>

      <div className="mt-6 flex flex-col items-center gap-3">
        {state.kind === "idle" && (
          <Button onClick={runDiscover}>
            <Sparkles size={15} /> Fetch my first jobs
          </Button>
        )}
        {state.kind === "running" && (
          <Button loading loadingLabel="Fetching from 43 sources (20-30s)…" />
        )}
        {state.kind === "ok" && (
          <p className="flex items-center gap-1.5 text-sm text-emerald-400 light:text-emerald-600">
            <CheckCircle2 size={15} />
            Found {state.inserted} opportunities across {state.sources} sources.
          </p>
        )}
        {state.kind === "error" && (
          <p className="text-sm text-red-400 light:text-red-600">{state.message}</p>
        )}

        <Link href="/" className={buttonVariants({ variant: state.kind === "ok" ? "primary" : "secondary" })}>
          Go to dashboard <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
