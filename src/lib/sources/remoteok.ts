import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Remote OK: JSON API, no auth, global remote jobs
// https://remoteok.com/api

interface RemoteOKJob {
  id: string;
  slug: string;
  url: string;
  // RemoteOK's live API returns the job title under `position`, not
  // `title` (confirmed: every job in a live pull had `position` and none
  // had `title`). Keep `title` as a fallback in case that ever changes
  // back rather than assuming either field is permanent.
  position?: string;
  title?: string;
  company: string;
  company_logo: string;
  date: string;
  description: string;
  location: string;
  salary_min: number;
  salary_max: number;
  tags: string[];
}

export const remoteok: SourceAdapter = {
  name: "remoteok",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://remoteok.com/api", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
      });
      if (!res.ok) return [];
      const raw = await res.json() as RemoteOKJob[];

      // First element is metadata, skip it
      const jobs = raw.slice(1);

      return jobs.map((job) => {
        const salary =
          job.salary_min && job.salary_max
            ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
            : undefined;

        // Detect freelance/contract by tags
        const tags = (job.tags || []).map(t => t.toLowerCase());
        const isFreelance = tags.some(t =>
          ["contract", "freelance", "part-time", "part time", "contractor"].includes(t)
        );

        return {
          source: "remoteok",
          externalId: String(job.id),
          title: job.position || job.title || "Untitled role",
          company: job.company || "Unknown",
          url: job.url || `https://remoteok.com/remote-jobs/${job.slug}`,
          description: job.description || "",
          location: job.location || "Remote",
          salary,
          techStack: [...extractTechStack(job.description || ""), ...(job.tags || [])],
          postedAt: job.date ? new Date(job.date) : undefined,
          type: isFreelance ? "FREELANCE" : undefined,
        };
      });
    } catch {
      console.error("RemoteOK fetch failed");
      return [];
    }
  },
};