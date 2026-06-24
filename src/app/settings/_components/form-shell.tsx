"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/lib/settings/actions";

interface FormShellProps {
  title: string;
  description?: string;
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel?: string;
}

export function FormShell({
  title,
  description,
  action,
  children,
  submitLabel = "Save",
}: FormShellProps) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(
    action,
    null,
  );

  return (
    <form action={formAction} className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="text-sm text-zinc-500 mt-1">{description}</p>}
      </header>

      <div className="space-y-5">{children}</div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={pending}
          className="px-4 py-2 rounded-lg bg-emerald-500 text-zinc-950 font-medium text-sm hover:bg-emerald-400 disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {state && (
          <p className={`text-sm ${state.ok ? "text-emerald-400" : "text-red-400"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

interface FieldProps {
  label: string;
  name: string;
  hint?: string;
  type?: "text" | "email" | "url" | "number" | "tel";
  defaultValue?: string | number | null;
  required?: boolean;
  placeholder?: string;
}

export function Field({
  label,
  name,
  hint,
  type = "text",
  defaultValue,
  required,
  placeholder,
}: FieldProps) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-zinc-400 mb-1">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      <input
        type={type}
        name={name}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
      />
      {hint && <p className="text-[11px] text-zinc-600 mt-1">{hint}</p>}
    </label>
  );
}

interface TextAreaProps {
  label: string;
  name: string;
  hint?: string;
  defaultValue?: string;
  required?: boolean;
  rows?: number;
  placeholder?: string;
}

export function TextArea({
  label,
  name,
  hint,
  defaultValue,
  required,
  rows = 4,
  placeholder,
}: TextAreaProps) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-zinc-400 mb-1">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      <textarea
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        rows={rows}
        placeholder={placeholder}
        className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none font-mono"
      />
      {hint && <p className="text-[11px] text-zinc-600 mt-1">{hint}</p>}
    </label>
  );
}

interface ListInputProps {
  label: string;
  name: string;
  hint?: string;
  defaultValue?: string[];
  rows?: number;
}

// One item per line, or comma-separated — the action helpers split on both.
export function ListInput({ label, name, hint, defaultValue, rows = 4 }: ListInputProps) {
  return (
    <TextArea
      label={label}
      name={name}
      defaultValue={(defaultValue ?? []).join("\n")}
      hint={hint ?? "One per line, or comma-separated"}
      rows={rows}
    />
  );
}

interface CheckboxProps {
  label: string;
  name: string;
  defaultChecked?: boolean;
  hint?: string;
}

export function Checkbox({ label, name, defaultChecked, hint }: CheckboxProps) {
  return (
    <label className="flex items-start gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 accent-emerald-500"
      />
      <span>
        <span className="block text-sm text-zinc-200">{label}</span>
        {hint && <span className="block text-[11px] text-zinc-600">{hint}</span>}
      </span>
    </label>
  );
}