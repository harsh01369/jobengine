import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { updateProject, type ActionResult } from "@/lib/settings/actions";
import { parseList, parseJson } from "@/lib/sql-arrays";
import { FormShell } from "../../_components/form-shell";
import { ProjectFormFields } from "../_components/project-form-fields";

export const dynamic = "force-dynamic";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.userProject.findUnique({ where: { id } });
  if (!project) notFound();

  async function update(prev: ActionResult | null, form: FormData): Promise<ActionResult> {
    "use server";
    return updateProject(id, prev, form);
  }

  return (
    <FormShell
      title={`Edit: ${project.name}`}
      description="Cover letter generator and CV tailoring will reflect your changes on the next run."
      action={update}
      submitLabel="Save changes"
    >
      <ProjectFormFields
        defaults={{
          name: project.name,
          role: project.role,
          period: project.period,
          liveUrl: project.liveUrl,
          githubUrl: project.githubUrl,
          tagline: project.tagline,
          description: project.description,
          order: project.order,
          technologies: parseList(project.technologies),
          domains: parseList(project.domains),
          highlights: parseList(project.highlights),
          metrics: parseJson<{ label: string; value: string }[]>(project.metrics),
        }}
      />
    </FormShell>
  );
}