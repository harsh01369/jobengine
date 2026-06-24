import { Field, ListInput, TextArea } from "../../_components/form-shell";

interface Defaults {
  name?: string;
  role?: string | null;
  period?: string | null;
  liveUrl?: string | null;
  githubUrl?: string | null;
  tagline?: string;
  description?: string;
  order?: number;
  technologies?: string[];
  domains?: string[];
  highlights?: string[];
  metrics?: { label: string; value: string }[] | null;
}

export function ProjectFormFields({ defaults }: { defaults?: Defaults }) {
  const d = defaults ?? {};
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Project name" name="name" defaultValue={d.name ?? ""} required />
        <Field
          label="Role"
          name="role"
          defaultValue={d.role ?? ""}
          placeholder="Founder, Engineer, Contributor"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Period" name="period" defaultValue={d.period ?? ""} placeholder="2024 - 2025" />
        <Field
          label="Live URL"
          name="liveUrl"
          type="url"
          defaultValue={d.liveUrl ?? ""}
          placeholder="https://"
        />
        <Field
          label="GitHub URL"
          name="githubUrl"
          type="url"
          defaultValue={d.githubUrl ?? ""}
          placeholder="https://github.com/"
        />
      </div>

      <Field
        label="Tagline"
        name="tagline"
        defaultValue={d.tagline ?? ""}
        required
        placeholder="One sentence describing what the project does"
      />

      <TextArea
        label="Description"
        name="description"
        defaultValue={d.description ?? ""}
        required
        rows={4}
        hint="A paragraph describing the project, the problem it solved, and your role."
      />

      <ListInput
        label="Technologies"
        name="technologies"
        defaultValue={d.technologies ?? []}
        hint="One per line or comma-separated. Used for matching against JD keywords."
      />

      <ListInput
        label="Domains"
        name="domains"
        defaultValue={d.domains ?? []}
        hint="Problem domains this project covers. Examples: payments, ai, scraping, real-time, e-commerce."
      />

      <ListInput
        label="Highlights"
        name="highlights"
        defaultValue={d.highlights ?? []}
        rows={6}
        hint="Bullets for the CV. Each should mention a concrete tech + measurable result. CV tailoring reorders these by JD keyword overlap."
      />

      <TextArea
        label="Metrics (JSON)"
        name="metrics"
        defaultValue={JSON.stringify(d.metrics ?? [], null, 2)}
        rows={5}
        hint='Optional. Array of {label, value}. Used in CV header callouts. Example: [{"label": "Users", "value": "50k MAU"}, {"label": "Uptime", "value": "99.9%"}]'
      />

      <Field
        label="Display order"
        name="order"
        type="number"
        defaultValue={d.order ?? 0}
        hint="Lower numbers appear first. Use 0, 10, 20, etc. so you can insert later without renumbering."
      />
    </>
  );
}