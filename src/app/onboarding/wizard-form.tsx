"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";
import type { ActionResult } from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";

interface WizardFormProps {
  title: string;
  description?: string;
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  backHref: string;
  continueLabel?: string;
}

// Same shape as Settings' FormShell, but ends in "Continue" rather than
// "Save", and a failed action shows inline without leaving the page; a
// successful one is expected to redirect (the action itself calls
// redirect() on success, same pattern as settings/projects/new).
export function WizardForm({
  title,
  description,
  action,
  children,
  backHref,
  continueLabel = "Continue",
}: WizardFormProps) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(
    action,
    null,
  );

  return (
    <form action={formAction} className="space-y-6">
      <header>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-zinc-500 mt-1.5">{description}</p>}
      </header>

      <div className="space-y-5">{children}</div>

      {state && !state.ok && (
        <p className="flex items-center gap-1.5 text-sm text-red-400 light:text-red-600">
          <AlertCircle size={15} /> {state.message}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-zinc-800 pt-5 light:border-zinc-200">
        <Link
          href={backHref}
          className="text-sm text-zinc-500 transition-colors hover:text-zinc-300 light:hover:text-zinc-700"
        >
          Back
        </Link>
        <Button type="submit" loading={pending} loadingLabel="Saving…">
          {continueLabel} <ArrowRight size={14} />
        </Button>
      </div>
    </form>
  );
}
