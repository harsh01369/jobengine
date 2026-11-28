"use client";

import { useState } from "react";
import { FileText, Mail, Send, ExternalLink, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

interface Props {
  opportunityId: string;
  applyUrl: string;
}

type ApplyState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "ok"; status: string; platform: string; fieldsCompleted: number; fieldsFailed: number }
  | { kind: "error"; message: string };

export function OpportunityActions({ opportunityId, applyUrl }: Props) {
  const [coverState, setCoverState] = useState<
    { kind: "idle" } | { kind: "running" } | { kind: "ok"; text: string } | { kind: "error"; message: string }
  >({ kind: "idle" });
  const [applyState, setApplyState] = useState<ApplyState>({ kind: "idle" });
  const [autoSubmit, setAutoSubmit] = useState(false);

  function formatReadinessError(body: { error?: string; reasons?: string[]; next?: string }): string {
    const parts: string[] = [];
    if (body.error) parts.push(body.error);
    if (body.reasons?.length) parts.push(...body.reasons);
    if (body.next) parts.push(body.next);
    return parts.join(" — ");
  }

  async function generateCover() {
    setCoverState({ kind: "running" });
    try {
      const res = await fetch(`/api/ai/cover-letter/${opportunityId}`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        setCoverState({ kind: "error", message: formatReadinessError(body) });
        return;
      }
      setCoverState({ kind: "ok", text: body.text });
    } catch (err) {
      setCoverState({ kind: "error", message: err instanceof Error ? err.message : "Failed" });
    }
  }

  async function runApply() {
    setApplyState({ kind: "running" });
    try {
      const res = await fetch(`/api/application/auto-apply/${opportunityId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoSubmit, generateCoverLetter: true }),
      });
      const body = await res.json();
      if (!res.ok) {
        setApplyState({ kind: "error", message: formatReadinessError(body) });
        return;
      }
      setApplyState({
        kind: "ok",
        status: body.status,
        platform: body.platform,
        fieldsCompleted: (body.fieldsCompleted ?? []).length,
        fieldsFailed: (body.fieldsFailed ?? []).length,
      });
    } catch (err) {
      setApplyState({ kind: "error", message: err instanceof Error ? err.message : "Failed" });
    }
  }

  return (
    <div className="mt-3 pt-3 border-t border-zinc-800 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`/api/cv/download/${opportunityId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
        >
          <FileText size={11} /> Tailored CV
        </a>
        <button
          type="button"
          onClick={generateCover}
          disabled={coverState.kind === "running"}
          className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 disabled:opacity-50 transition-colors"
        >
          {coverState.kind === "running" ? (
            <Loader2 size={11} className="animate-spin" />
          ) : (
            <Mail size={11} />
          )}
          {coverState.kind === "running" ? "Drafting…" : "Generate cover letter"}
        </button>
        <button
          type="button"
          onClick={runApply}
          disabled={applyState.kind === "running"}
          className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-zinc-950 font-medium disabled:opacity-50 transition-colors"
        >
          {applyState.kind === "running" ? (
            <Loader2 size={11} className="animate-spin" />
          ) : (
            <Send size={11} />
          )}
          {applyState.kind === "running" ? "Filling form…" : "Auto-apply"}
        </button>
        <label className="text-[10px] text-zinc-500 flex items-center gap-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSubmit}
            onChange={(e) => setAutoSubmit(e.target.checked)}
            className="accent-emerald-500"
          />
          submit too (advanced)
        </label>
        <a
          href={applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded text-zinc-500 hover:text-zinc-300 ml-auto transition-colors"
        >
          Open listing <ExternalLink size={10} />
        </a>
      </div>

      {coverState.kind === "ok" && (
        <details className="animate-fade-up bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-xs">
          <summary className="cursor-pointer text-zinc-400">Cover letter draft (click to expand)</summary>
          <pre className="mt-2 whitespace-pre-wrap text-zinc-300">{coverState.text}</pre>
        </details>
      )}
      {coverState.kind === "error" && (
        <p className="animate-fade-up flex items-center gap-1.5 text-[11px] text-red-400">
          <AlertCircle size={12} /> Cover letter failed: {coverState.message}
        </p>
      )}

      {applyState.kind === "ok" && (
        <p className="animate-fade-up flex items-center gap-1.5 text-[11px] text-emerald-400">
          <CheckCircle2 size={12} />
          {applyState.platform} — {applyState.status} · {applyState.fieldsCompleted} filled · {applyState.fieldsFailed} failed
        </p>
      )}
      {applyState.kind === "error" && (
        <p className="animate-fade-up flex items-center gap-1.5 text-[11px] text-red-400">
          <AlertCircle size={12} /> Auto-apply failed: {applyState.message}
        </p>
      )}
    </div>
  );
}
