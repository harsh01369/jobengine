import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { saveProfile, type ActionResult } from "@/lib/settings/actions";
import { Field } from "@/app/(app)/settings/_components/form-shell";
import { WizardForm } from "../wizard-form";

export const dynamic = "force-dynamic";

async function saveAndContinue(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  "use server";
  const result = await saveProfile(prev, form);
  if (result.ok) redirect("/onboarding/skills");
  return result;
}

export default async function OnboardingProfilePage() {
  const profile = await prisma.userProfile.findFirst({ orderBy: { createdAt: "asc" } });

  return (
    <WizardForm
      title="Who are you?"
      description="Used in CV generation, cover letters, and ATS form fills."
      action={saveAndContinue}
      backHref="/onboarding"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name" name="firstName" defaultValue={profile?.firstName} required />
        <Field label="Last name" name="lastName" defaultValue={profile?.lastName} required />
      </div>
      <Field
        label="Email"
        name="email"
        type="email"
        defaultValue={profile?.email}
        required
        hint="Used as the from-address for cover letters and in ATS form fills."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Phone" name="phone" type="tel" defaultValue={profile?.phone ?? ""} />
        <Field label="Location" name="location" defaultValue={profile?.location ?? ""} />
      </div>
    </WizardForm>
  );
}
