import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Arbeitnow — Free API, strong European remote job coverage
// https://www.arbeitnow.com/api/job-board-api

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
}

export const arbeitnow: SourceAdapter = {
  name: "arbeitnow",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    let page = 1;
    const maxPages = 3;

    while (page <= maxPages) {
      try {
        const res = await fetch(
          `https://www.arbeitnow.com/api/job-board-api?page=${page}`,
          { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
        );
        if (!res.ok) break;
        const data = await res.json() as { data: ArbeitnowJob[] };
        if (!data.data.length) break;

        for (const job of data.data) {
          if (!job.remote) continue; // only remote jobs

          allJobs.push({
            source: "arbeitnow",
            externalId: job.slug,
            title: job.title || "Untitled role",
            company: job.company_name || "Unknown",
            url: job.url || `https://www.arbeitnow.com/view/${job.slug}`,
            description: job.description,
            location: job.location || "Remote",
            techStack: [...extractTechStack(job.description), ...(job.tags || [])],
            postedAt: job.created_at ? new Date(job.created_at * 1000) : undefined,
          });
        }

        page++;
      } catch {
        console.error(`Arbeitnow fetch failed page ${page}`);
        break;
      }
    }

    return allJobs;
  },
};
