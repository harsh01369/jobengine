"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
  UploadCloud,
  FileText,
  X,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Copy,
  Check,
} from "lucide-react";
import { extractCvAction, confirmCvImportAction, type ExtractState } from "@/lib/cv/import-actions";
import type { ExtractedCV } from "@/lib/cv/extract";
import type { ActionResult } from "@/lib/settings/actions";
import { Field, TextArea } from "../../_components/form-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const initialExtractState: ExtractState = { ok: false, version: 0 };
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ImportCVPage() {
  const [extractState, extractFormAction, extracting] = useActionState<ExtractState, FormData>(
    extractCvAction,
    initialExtractState,
  );
  const [saveState, saveFormAction, saving] = useActionState<ActionResult | null, FormData>(
    confirmCvImportAction,
    null,
  );

  const data = extractState.ok ? extractState.data : undefined;
  const step = saveState?.ok ? 3 : data ? 2 : 1;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Import CV</h1>
        <p className="text-sm text-zinc-500 mt-1.5 max-w-xl">
          Upload a PDF or paste your CV text. AI drafts your profile and CV data from it so you
          review and fix anything before it&rsquo;s saved. Nothing is written to your profile
          until you confirm.
        </p>
      </header>

      <Stepper step={step} />

      <UploadCard
        extractFormAction={extractFormAction}
        extracting={extracting}
        extractState={extractState}
      />

      {data && (
        <ReviewCard
          key={extractState.version}
          data={data}
          saveFormAction={saveFormAction}
          saving={saving}
          saveState={saveState}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------
// Stepper
// ---------------------------------------------------------------

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  const items = [
    { n: 1, label: "Upload" },
    { n: 2, label: "Review" },
    { n: 3, label: "Saved" },
  ] as const;

  return (
    <ol className="flex items-center gap-2 select-none">
      {items.map((item, i) => {
        const state = step > item.n ? "done" : step === item.n ? "active" : "pending";
        return (
          <li key={item.n} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                state === "done"
                  ? "bg-emerald-500/10 text-emerald-400 light:text-emerald-700"
                  : state === "active"
                    ? "bg-zinc-800 text-zinc-100 border border-emerald-500/40 light:bg-zinc-100 light:text-zinc-900"
                    : "bg-zinc-900 text-zinc-600 light:bg-zinc-100 light:text-zinc-400"
              }`}
            >
              {state === "done" ? (
                <Check size={13} strokeWidth={2.5} />
              ) : (
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    state === "active"
                      ? "bg-emerald-500 text-zinc-950"
                      : "bg-zinc-800 text-zinc-500 light:bg-zinc-200 light:text-zinc-500"
                  }`}
                >
                  {item.n}
                </span>
              )}
              {item.label}
            </div>
            {i < items.length - 1 && (
              <div
                className={`h-px w-8 transition-colors ${
                  step > item.n ? "bg-emerald-500/40" : "bg-zinc-800 light:bg-zinc-200"
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------
// Upload card
// ---------------------------------------------------------------

function UploadCard({
  extractFormAction,
  extracting,
  extractState,
}: {
  extractFormAction: (formData: FormData) => void;
  extracting: boolean;
  extractState: ExtractState;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [copied, setCopied] = useState(false);

  function acceptFile(f: File | undefined) {
    if (!f) return;
    const looksLikePdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
    if (!looksLikePdf) {
      setFileError("Only PDF files are supported. Paste your CV as text instead.");
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setFileError(`That file is ${formatBytes(f.size)}. Keep it under ${formatBytes(MAX_FILE_BYTES)}.`);
      return;
    }
    setFileError(null);
    setFile(f);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped && inputRef.current) {
      inputRef.current.files = e.dataTransfer.files;
    }
    acceptFile(dropped);
  }

  function clearFile() {
    setFile(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function copyRawText() {
    if (!extractState.rawText) return;
    try {
      await navigator.clipboard.writeText(extractState.rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable, user can still select the text manually
    }
  }

  return (
    <Card as="form" action={extractFormAction} className="space-y-4 p-5">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragOver
            ? "border-emerald-500 bg-emerald-500/5"
            : file
              ? "border-emerald-500/40 bg-emerald-500/[0.03]"
              : "border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900/60 light:border-zinc-200 light:hover:border-zinc-300 light:hover:bg-zinc-50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          name="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => acceptFile(e.target.files?.[0])}
        />

        {file ? (
          <>
            <FileText className="text-emerald-400" size={28} />
            <p className="text-sm font-medium text-zinc-100 light:text-zinc-900">{file.name}</p>
            <p className="text-xs text-zinc-500">{formatBytes(file.size)}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearFile();
              }}
              className="mt-1 flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400 light:hover:text-red-600"
            >
              <X size={12} /> Remove
            </button>
          </>
        ) : (
          <>
            <UploadCloud className="text-zinc-500" size={28} />
            <p className="text-sm text-zinc-300 light:text-zinc-600">
              <span className="text-emerald-400 font-medium light:text-emerald-600">Click to upload</span> or
              drag your CV here
            </p>
            <p className="text-xs text-zinc-600 light:text-zinc-400">PDF, up to {formatBytes(MAX_FILE_BYTES)}</p>
          </>
        )}
      </div>

      {fileError && (
        <p className="flex items-center gap-1.5 text-xs text-red-400 light:text-red-600">
          <AlertCircle size={13} /> {fileError}
        </p>
      )}

      <button
        type="button"
        onClick={() => setShowPaste((v) => !v)}
        className="text-xs text-zinc-500 hover:text-zinc-300 light:hover:text-zinc-700"
      >
        {showPaste ? "Hide paste option" : "No PDF handy? Paste text instead"}
      </button>

      {showPaste && (
        <div className="animate-fade-up">
          <TextArea
            label="Paste CV text"
            name="rawText"
            rows={8}
            placeholder="Paste the plain text of your CV here."
          />
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={!!fileError} loading={extracting} loadingLabel="Reading your CV…">
          <Sparkles size={15} /> Extract with AI
        </Button>
        {!extractState.ok && extractState.error && (
          <p className="flex items-center gap-1.5 text-sm text-red-400 light:text-red-600">
            <AlertCircle size={14} /> {extractState.error}
          </p>
        )}
      </div>

      {!extractState.ok && extractState.rawText && (
        <div className="animate-fade-up pt-2">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-zinc-500">
              The AI couldn&rsquo;t structure this into JSON, but here&rsquo;s the text it read. Copy what you
              need into{" "}
              <Link href="/settings/cv" className="text-emerald-400 hover:underline light:text-emerald-600">
                Settings &gt; CV data
              </Link>
              .
            </p>
            <button
              type="button"
              onClick={copyRawText}
              className="shrink-0 flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 ml-3 light:hover:text-zinc-800"
            >
              {copied ? (
                <Check size={12} className="text-emerald-400 light:text-emerald-600" />
              ) : (
                <Copy size={12} />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <textarea
            readOnly
            rows={10}
            value={extractState.rawText}
            className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-md text-xs text-zinc-400 font-mono light:bg-white light:border-zinc-200"
          />
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------
// Review card
// ---------------------------------------------------------------

function ReviewCard({
  data,
  saveFormAction,
  saving,
  saveState,
}: {
  data: ExtractedCV;
  saveFormAction: (formData: FormData) => void;
  saving: boolean;
  saveState: ActionResult | null;
}) {
  if (saveState?.ok) {
    return (
      <Card className="animate-fade-up bg-emerald-500/[0.04] border-emerald-500/20 p-6 light:bg-emerald-50 light:border-emerald-200">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="text-emerald-400 shrink-0 mt-0.5 light:text-emerald-600" size={22} />
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100 light:text-zinc-900">Saved</h2>
              <p className="text-sm text-zinc-400 mt-1">
                Your profile and CV data are updated. Cover letters and tailored CVs need at least
                one real project to reference next.
              </p>
            </div>
            <Link
              href="/settings/projects/new"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400 hover:text-emerald-300 light:text-emerald-600 light:hover:text-emerald-700"
            >
              Add a project <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      as="form"
      action={saveFormAction}
      className="animate-fade-up space-y-5 bg-emerald-500/[0.03] border-emerald-500/20 p-5 light:bg-emerald-50/60 light:border-emerald-200"
    >
      <header className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-emerald-400 light:text-emerald-600" />
          <h2 className="text-lg font-semibold light:text-zinc-900">Review before saving</h2>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge tone="accent">{data.experience.length} roles</Badge>
          <Badge tone="accent">{data.education.length} degrees</Badge>
          <Badge tone="accent">{Object.keys(data.skillSections).length} skill groups</Badge>
        </div>
      </header>
      <p className="text-sm text-zinc-500 -mt-3">
        This came from AI reading your CV. Fix anything wrong, then save.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="First name" name="firstName" defaultValue={data.firstName} required />
        <Field label="Last name" name="lastName" defaultValue={data.lastName} required />
        <Field label="Email" name="email" type="email" defaultValue={data.email} required />
        <Field label="Phone" name="phone" type="tel" defaultValue={data.phone} />
        <Field label="Location" name="location" defaultValue={data.location} />
        <Field label="LinkedIn URL" name="linkedinUrl" type="url" defaultValue={data.linkedinUrl} />
        <Field label="GitHub URL" name="githubUrl" type="url" defaultValue={data.githubUrl} />
        <Field label="Portfolio URL" name="portfolioUrl" type="url" defaultValue={data.portfolioUrl} />
      </div>

      <TextArea
        label="Summary"
        name="summary"
        defaultValue={data.summary}
        required
        rows={4}
        hint="One paragraph at the top of your CV. Three to four sentences."
      />

      <TextArea
        label="Experience (JSON array)"
        name="experience"
        defaultValue={JSON.stringify(data.experience, null, 2)}
        rows={16}
        hint='[{ "title", "company", "companyNote"?, "dates", "location"?, "bullets": ["...", "..."] }, ...]'
      />

      <TextArea
        label="Education (JSON array)"
        name="education"
        defaultValue={JSON.stringify(data.education, null, 2)}
        rows={8}
        hint='[{ "degree", "institution", "dates", "detail"? }, ...]'
      />

      <TextArea
        label="Skill sections (JSON object)"
        name="skillSections"
        defaultValue={JSON.stringify(data.skillSections, null, 2)}
        rows={8}
        hint='{ "Languages": "TypeScript, Python", "Frontend": "React, Tailwind", ... }'
      />

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" loading={saving} loadingLabel="Saving…">
          Save to profile
        </Button>
        <Link href="/settings/cv" className="text-sm text-zinc-500 hover:text-zinc-300 light:hover:text-zinc-700">
          Cancel, edit JSON manually instead
        </Link>
      </div>

      {saveState && !saveState.ok && (
        <p className="flex items-center gap-1.5 text-sm text-red-400 light:text-red-600">
          <AlertCircle size={14} /> {saveState.message}
        </p>
      )}
    </Card>
  );
}
