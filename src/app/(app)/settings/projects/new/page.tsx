import { redirect } from "next/navigation";
import { createProject, type ActionResult } from "@/lib/settings/actions";
import { FormShell } from "../../_components/form-shell";
import { ProjectFormFields } from "../_components/project-form-fields";

export const dynamic = "force-dynamic";

async function createAndRedirect(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  "use server";
  const result = await createProject(prev, form);
  if (result.ok) redirect("/settings/projects");
  return result;
}

export default function NewProjectPage() {
  return (
    <FormShell
      title="New project"
      description="Adds a project the cover letter generator and CV tailoring can reference."
      action={createAndRedirect}
      submitLabel="Create project"
    >
      <ProjectFormFields />
    </FormShell>
  );
}