import Link from "next/link";
import { UploadCloud, ArrowRight, ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default function OnboardingCVPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-bold tracking-tight">Last step: your CV</h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Powers the tailored CV PDF and gives the cover letter generator your real experience
          and education.
        </p>
      </header>

      <Card className="flex items-start gap-4 p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-emerald-400 light:bg-zinc-100 light:text-emerald-600">
          <UploadCloud size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-zinc-100 light:text-zinc-900">Import an existing CV</p>
          <p className="mt-1 text-sm text-zinc-500">
            Upload a PDF and AI drafts your summary, experience, and education from it. You
            review everything before anything is saved.
          </p>
          <Link
            href="/settings/cv/import"
            className={buttonVariants({ variant: "secondary", size: "sm", className: "mt-3" })}
          >
            Import CV <ArrowRight size={13} />
          </Link>
        </div>
      </Card>

      <div className="flex items-center justify-between border-t border-zinc-800 pt-5 light:border-zinc-200">
        <Link
          href="/onboarding/project"
          className="text-sm text-zinc-500 transition-colors hover:text-zinc-300 light:hover:text-zinc-700"
        >
          Back
        </Link>
        <Link href="/onboarding/done" className={buttonVariants()}>
          Skip for now, finish setup <ArrowRight size={14} />
        </Link>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-zinc-600 light:text-zinc-400">
        <ArrowLeft size={11} /> You can also fill in CV data by hand later from Settings &gt; CV
        data.
      </p>
    </div>
  );
}
