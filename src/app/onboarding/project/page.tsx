import { redirect } from "next/navigation";
import { createProject, type ActionResult } from "@/lib/settings/actions";
import { Field, ListInput, TextArea } from "@/app/(app)/settings/_components/form-shell";
import { WizardForm } from "../wizard-form";

export const dynamic = "force-dynamic";

async function saveAndContinue(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  "use server";
  const result = await createProject(prev, form);
  if (result.ok) redirect("/onboarding/cv");
  return result;
}

export default function OnboardingProjectPage() {
  return (
    <WizardForm
      title="Tell us about one thing you've built"
      description="Cover letters and tailored CVs reference your real projects — one is enough to start, add more anytime in Settings."
      action={saveAndContinue}
      backHref="/onboarding/targets"
    >
      <Field
        label="Project name"
        name="name"
        required
        placeholder="e.g. Internal analytics dashboard"
      />
      <Field
        label="One-line tagline"
        name="tagline"
        required
        placeholder="A short description shown in cover letters"
      />
      <TextArea
        label="What did you build, for whom, and what problem did it solve?"
        name="description"
        required
        rows={4}
        placeholder="The cover letter generator uses this to ground its references to your real work."
      />
      <ListInput
        label="Technologies"
        name="technologies"
        hint="One per line, or comma-separated. Examples: React, TypeScript, PostgreSQL."
      />
    </WizardForm>
  );
}
