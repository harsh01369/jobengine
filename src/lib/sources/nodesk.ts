import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Himalayas Extended — Fetches pages 1-5 (offset 50-250) from Himalayas API
// to supplement the main himalayas adapter which only fetches page 0.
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

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const nodesk: SourceAdapter = {
  name: "himalayas-extended",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    const offsets = [50, 100, 150, 200, 250]; // pages 1-5

    for (const offset of offsets) {
      try {
        const res = await fetch(
          `https://himalayas.app/jobs/api?limit=50&offset=${offset}`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!res.ok) {
          console.error(`Himalayas extended offset ${offset} returned ${res.status}`);
          break;
        }

        const data = (await res.json()) as { jobs: HimalayasJob[] };
        if (!data.jobs?.length) break;

        for (const job of data.jobs.filter(j => j.id)) {
          const salary =
            job.minSalary && job.maxSalary
              ? `${job.salaryCurrency || "$"}${job.minSalary.toLocaleString()} - ${job.salaryCurrency || "$"}${job.maxSalary.toLocaleString()}`
              : job.salary || undefined;

          allJobs.push({
            source: "himalayas-extended",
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
          });
        }

        // Be polite: 300ms between page requests
        if (offset < 250) await delay(300);
      } catch (err) {
        console.error(`Himalayas extended fetch failed at offset ${offset}:`, err);
        break;
      }
    }

    return allJobs;
  },
};
