import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Remotive — Free API, no auth, global remote jobs
// https://remotive.com/api/remote-jobs

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  company_logo_url: string;
  category: string;
  tags: string[];
  job_type: string;
  publication_date: string;
  candidate_required_location: string;
  salary: string;
  description: string;
}

export const remotive: SourceAdapter = {
  name: "remotive",

  async fetch(): Promise<RawOpportunity[]> {
    const categories = ["software-dev", "data", "devops"];
    const allJobs: RawOpportunity[] = [];

    for (const category of categories) {
      try {
        const res = await fetch(
          `https://remotive.com/api/remote-jobs?category=${category}&limit=50`,
          { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
        );
        if (!res.ok) continue;
        const data = await res.json() as { jobs: RemotiveJob[] };

        for (const job of data.jobs) {
          // Detect freelance/contract by job_type field
          const isFreelance = ["contract", "freelance", "part_time"].includes(
            (job.job_type || "").toLowerCase().replace(/[- ]/g, "_")
          );

          allJobs.push({
            source: "remotive",
            externalId: String(job.id),
            title: job.title || "Untitled role",
            company: job.company_name || "Unknown",
            url: job.url,
            description: job.description || "",
            location: job.candidate_required_location || "Remote",
            salary: job.salary || undefined,
            techStack: [...extractTechStack(job.description || ""), ...(job.tags || [])],
            postedAt: job.publication_date ? new Date(job.publication_date) : undefined,
            type: isFreelance ? "FREELANCE" : undefined,
          });
        }
      } catch {
        console.error(`Remotive fetch failed for category: ${category}`);
      }
    }

    return allJobs;
  },
};