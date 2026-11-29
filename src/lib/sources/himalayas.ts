import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Himalayas — Free API, global remote jobs
// https://himalayas.app/jobs/api

interface HimalayasJob {
  id: string;
  title: string;
  excerpt: string;
  description: string;
  companyName: string;
  companyLogo: string;
  applicationLink: string;
  categories: string[];
  tags: string[];
  seniority: string[];
  locations: string[];
  timezones: string[];
  publishedDate: string;
  salary?: string;
  minSalary?: number;
  maxSalary?: number;
  salaryCurrency?: string;
}

export const himalayas: SourceAdapter = {
  name: "himalayas",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://himalayas.app/jobs/api?limit=50&offset=0",
        { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
      );
      if (!res.ok) return [];
      const data = await res.json() as { jobs: HimalayasJob[] };

      return data.jobs.filter(job => job.id).map((job) => {
        const salary =
          job.minSalary && job.maxSalary
            ? `${job.salaryCurrency || "$"}${job.minSalary.toLocaleString()} - ${job.salaryCurrency || "$"}${job.maxSalary.toLocaleString()}`
            : job.salary || undefined;

        return {
          source: "himalayas",
          externalId: job.id,
          title: job.title || "Untitled role",
          company: job.companyName || "Unknown",
          url: job.applicationLink || `https://himalayas.app/jobs/${job.id}`,
          description: job.description || job.excerpt,
          location: job.locations?.join(", ") || "Remote",
          salary,
          techStack: [...extractTechStack(job.description || ""), ...(job.tags || [])],
          level: job.seniority?.join(", "),
          postedAt: job.publishedDate ? new Date(job.publishedDate) : undefined,
        };
      });
    } catch {
      console.error("Himalayas fetch failed");
      return [];
    }
  },
};
