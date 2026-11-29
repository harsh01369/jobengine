"use client";

import { useState } from "react";
import {
  FileText,
  Mail,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
  Copy,
  Check,
  Lock,
  LockOpen,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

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
  const [copied, setCopied] = useState(false);

  function formatReadinessError(body: { error?: string; reasons?: string[]; next?: string }): string {
    const parts: string[] = [];
    if (body.error) parts.push(body.error);
    if (body.reasons?.length) parts.push(...body.reasons);
    if (body.next) parts.push(body.next);
    return parts.join(". ");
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

  async function copyLetter() {
    if (coverState.kind !== "ok") return;
    try {
      await navigator.clipboard.writeText(coverState.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <a
          href={`/api/cv/download/${opportunityId}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Download tailored CV"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "p-1.5" })}
        >
          <FileText size={13} />
        </a>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title="Generate cover letter"
          className="p-1.5"
          onClick={generateCover}
          loading={coverState.kind === "running"}
        >
          <Mail size={13} />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title={autoSubmit ? "Will submit for real. Click to disarm." : "Fill only, won't submit. Click to arm."}
          className={`p-1.5 ${autoSubmit ? "text-amber-400 hover:text-amber-300 light:text-amber-600 light:hover:text-amber-700" : ""}`}
          onClick={() => setAutoSubmit((v) => !v)}
        >
          {autoSubmit ? <LockOpen size={13} /> : <Lock size={13} />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title={autoSubmit ? "Fill and submit application" : "Fill application form (no submit)"}
          className="p-1.5"
          onClick={runApply}
          loading={applyState.kind === "running"}
        >
          <Send size={13} />
        </Button>
        <a
          href={applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open original listing"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "p-1.5" })}
        >
          <ExternalLink size={13} />
        </a>
      </div>

      {coverState.kind === "error" && (
        <p className="flex items-center gap-1 text-[11px] text-red-400 light:text-red-600">
          <AlertCircle size={11} /> Cover letter failed
        </p>
      )}
      {applyState.kind === "ok" && (
        <p className="flex items-center gap-1 text-[11px] text-emerald-400 light:text-emerald-600">
          <CheckCircle2 size={11} />
          {applyState.status} · {applyState.fieldsCompleted} filled
          {applyState.fieldsFailed > 0 ? ` · ${applyState.fieldsFailed} failed` : ""}
        </p>
      )}
      {applyState.kind === "error" && (
        <p className="flex items-center gap-1 text-[11px] text-red-400 light:text-red-600">
          <AlertCircle size={11} /> Auto-apply failed
        </p>
      )}

      {coverState.kind === "ok" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-lg border border-zinc-800 bg-zinc-900 p-5 light:border-zinc-200 light:bg-white">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-zinc-100 light:text-zinc-900">Cover letter draft</h3>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" className="p-1.5" onClick={copyLetter}>
                  {copied ? (
                    <Check size={13} className="text-emerald-400 light:text-emerald-600" />
                  ) : (
                    <Copy size={13} />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="p-1.5"
                  onClick={() => setCoverState({ kind: "idle" })}
                >
                  <X size={13} />
                </Button>
              </div>
            </div>
            <pre className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-sm text-zinc-300 light:text-zinc-700">
              {coverState.text}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
