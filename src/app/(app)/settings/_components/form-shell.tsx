"use client";

import { useActionState } from "react";
import { CheckCircle2, AlertCircle, Save } from "lucide-react";
import type { ActionResult } from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";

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
    <form action={formAction} className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-zinc-500 mt-1.5 max-w-2xl">{description}</p>}
      </header>

      <div className="space-y-5">{children}</div>

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" loading={pending} loadingLabel="Saving…">
          <Save size={15} /> {submitLabel}
        </Button>
        {state && (
          <p
            className={`animate-fade-up flex items-center gap-1.5 text-sm ${
              state.ok ? "text-emerald-400 light:text-emerald-600" : "text-red-400 light:text-red-600"
            }`}
          >
            {state.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

const inputClass =
  "w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-md text-sm text-zinc-100 " +
  "placeholder:text-zinc-600 focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/10 " +
  "focus:outline-none transition-colors " +
  "light:bg-white light:border-zinc-200 light:text-zinc-900 light:placeholder:text-zinc-400";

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
    <label className="block group">
      <span className="block text-xs font-medium text-zinc-400 mb-1.5 group-focus-within:text-emerald-400 transition-colors light:text-zinc-600 light:group-focus-within:text-emerald-600">
        {label}
        {required && <span className="text-red-400 ml-0.5 light:text-red-500">*</span>}
      </span>
      <input
        type={type}
        name={name}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        className={inputClass}
      />
      {hint && <p className="text-[11px] text-zinc-600 mt-1 light:text-zinc-400">{hint}</p>}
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
    <label className="block group">
      <span className="block text-xs font-medium text-zinc-400 mb-1.5 group-focus-within:text-emerald-400 transition-colors light:text-zinc-600 light:group-focus-within:text-emerald-600">
        {label}
        {required && <span className="text-red-400 ml-0.5 light:text-red-500">*</span>}
      </span>
      <textarea
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        rows={rows}
        placeholder={placeholder}
        className={`${inputClass} font-mono`}
      />
      {hint && <p className="text-[11px] text-zinc-600 mt-1 light:text-zinc-400">{hint}</p>}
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

// One item per line, or comma-separated. The action helpers split on both.
export function ListInput({ label, name, hint, defaultValue, rows = 4 }: ListInputProps) {
  const count = (defaultValue ?? []).length;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <TextArea
          label={label}
          name={name}
          defaultValue={(defaultValue ?? []).join("\n")}
          hint={hint ?? "One per line, or comma-separated"}
          rows={rows}
        />
      </div>
      {count > 0 && (
        <p className="text-[11px] text-emerald-500/70 mt-1 light:text-emerald-700">
          {count} {count === 1 ? "entry" : "entries"} configured
        </p>
      )}
    </div>
  );
}

interface SegmentedProps {
  label: string;
  name: string;
  hint?: string;
  options: { value: string; label: string }[];
  defaultValue: string;
}

// Native radio inputs under the hood (so this posts with the rest of the
// form like any other field) styled as a segmented control, same visual
// language as the theme toggle in the topbar.
export function Segmented({ label, name, hint, options, defaultValue }: SegmentedProps) {
  return (
    <div>
      <span className="block text-xs font-medium text-zinc-400 mb-1.5 light:text-zinc-600">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex items-center rounded-md border border-zinc-800 bg-zinc-950 p-0.5 light:border-zinc-200 light:bg-white"
      >
        {options.map((opt) => (
          <label key={opt.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={opt.value}
              defaultChecked={defaultValue === opt.value}
              className="peer sr-only"
            />
            <span className="block rounded px-3 py-1.5 text-sm text-zinc-400 transition-colors peer-checked:bg-zinc-800 peer-checked:text-zinc-100 light:text-zinc-500 light:peer-checked:bg-zinc-100 light:peer-checked:text-zinc-900">
              {opt.label}
            </span>
          </label>
        ))}
      </div>
      {hint && <p className="text-[11px] text-zinc-600 mt-1.5 light:text-zinc-400">{hint}</p>}
    </div>
  );
}

interface CheckboxProps {
  label: string;
  name: string;
  defaultChecked?: boolean;
  hint?: string;
}

// Styled as a toggle switch rather than a native checkbox; the input stays
// native (keyboard/form semantics intact), only visually replaced via peer.
export function Checkbox({ label, name, defaultChecked, hint }: CheckboxProps) {
  return (
    <label className="flex items-start gap-3 cursor-pointer select-none group">
      <span className="relative inline-flex h-5 w-9 shrink-0 items-center mt-0.5">
        <input
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          className="peer sr-only"
        />
        <span className="absolute inset-0 rounded-full bg-zinc-800 border border-zinc-700 peer-checked:bg-emerald-500/90 peer-checked:border-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40 transition-colors light:bg-zinc-200 light:border-zinc-300" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-zinc-400 peer-checked:bg-zinc-950 peer-checked:translate-x-4 transition-transform transition-colors light:bg-white light:peer-checked:bg-white" />
      </span>
      <span>
        <span className="block text-sm text-zinc-200 group-hover:text-zinc-100 light:text-zinc-800 light:group-hover:text-zinc-900">
          {label}
        </span>
        {hint && <span className="block text-[11px] text-zinc-600 light:text-zinc-400">{hint}</span>}
      </span>
    </label>
  );
}
