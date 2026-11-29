import { prisma } from "@/lib/db";
import { saveProfile } from "@/lib/settings/actions";
import { Field, FormShell } from "../_components/form-shell";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const profile = await prisma.userProfile
    .findFirst({ orderBy: { createdAt: "asc" } })
    .catch(() => null);

  if (!profile) {
    return (
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-5 text-sm light:border-amber-200 light:bg-amber-50">
        Run <code className="text-amber-300 light:text-amber-700">npm run seed:profile</code> once to bootstrap a
        profile, then come back.
      </div>
    );
  }

  return (
    <FormShell
      title="Profile"
      description="Identity and contact details. Used in CV generation, cover letters, and ATS form fills."
      action={saveProfile}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="First name" name="firstName" defaultValue={profile.firstName} required />
        <Field label="Last name" name="lastName" defaultValue={profile.lastName} required />
      </div>

      <Field
        label="Email"
        name="email"
        type="email"
        defaultValue={profile.email}
        required
        hint="Used in ATS form fills and as the from-address for cover letters."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} />
        <Field label="Location" name="location" defaultValue={profile.location ?? ""} />
      </div>

      <Field
        label="Portfolio URL"
        name="portfolioUrl"
        type="url"
        defaultValue={profile.portfolioUrl ?? ""}
        placeholder="https://your-portfolio.com"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="GitHub URL"
          name="githubUrl"
          type="url"
          defaultValue={profile.githubUrl ?? ""}
          placeholder="https://github.com/yourusername"
        />
        <Field
          label="LinkedIn URL"
          name="linkedinUrl"
          type="url"
          defaultValue={profile.linkedinUrl ?? ""}
          placeholder="https://linkedin.com/in/yourname"
        />
      </div>

      <fieldset className="border border-zinc-800 rounded-lg p-4 space-y-4 light:border-zinc-200">
        <legend className="text-xs font-medium text-zinc-500 px-2">Education</legend>
        <Field
          label="Degree title"
          name="degreeTitle"
          defaultValue={profile.degreeTitle ?? ""}
          placeholder="BSc Computer Science"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="University" name="university" defaultValue={profile.university ?? ""} />
          <Field
            label="Graduation year"
            name="graduationYear"
            type="number"
            defaultValue={profile.graduationYear ?? ""}
          />
          <Field label="GPA" name="gpa" defaultValue={profile.gpa ?? ""} placeholder="3.5" />
        </div>
      </fieldset>
    </FormShell>
  );
}