import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// FindWork.dev — Free developer-focused job API
// https://findwork.dev/api/jobs/ — requires API token (free tier available)

interface FindWorkJob {
  id: number;
  role: string;
  company_name: string;
  company_num_employees: string | null;
  employment_type: string;
  location: string;
  remote: boolean;
  logo: string | null;
  url: string;
  text: string;
  date_posted: string;
  keywords: string[];
  source: string;
}

interface FindWorkResponse {
  count: number;
  next: string | null;
  results: FindWorkJob[];
}

export const findwork: SourceAdapter = {
  name: "findwork",

  async fetch(): Promise<RawOpportunity[]> {
    const apiKey = process.env.FINDWORK_API_KEY;
    if (!apiKey) {
      console.log("FindWork: skipping (no FINDWORK_API_KEY)");
      return [];
    }

    const allJobs: RawOpportunity[] = [];
    const searches = [
      "react",
      "typescript",
      "node",
      "next.js",
      "full stack",
      "ai engineer",
    ];

    for (const search of searches) {
      try {
        const params = new URLSearchParams({
          search,
          remote: "true",
          sort_by: "relevance",
        });
        const res = await fetch(
          `https://findwork.dev/api/jobs/?${params}`,
          {
            headers: {
              Authorization: `Token ${apiKey}`,
              "User-Agent": "jobengine/0.1 (job-search-tool)",
            },
          }
        );

        if (!res.ok) continue;
        const data = (await res.json()) as FindWorkResponse;

        for (const job of data.results || []) {
          allJobs.push({
            source: "findwork",
            externalId: String(job.id),
            title: job.role,
            company: job.company_name || "Unknown",
            url: job.url || `https://findwork.dev/job/${job.id}`,
            description: job.text || "",
            location: job.remote ? "Remote" : job.location || "Unknown",
            techStack: [
              ...extractTechStack(job.text || ""),
              ...(job.keywords || []),
            ],
            postedAt: job.date_posted ? new Date(job.date_posted) : undefined,
          });
        }
      } catch {
        console.error(`FindWork fetch failed for: ${search}`);
      }
    }

    // Deduplicate
    const seen = new Set<string>();
    return allJobs.filter((job) => {
      if (seen.has(job.externalId)) return false;
      seen.add(job.externalId);
      return true;
    });
  },
};
