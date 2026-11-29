import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Himalayas: Free API, global remote jobs
// https://himalayas.app/jobs/api

// Himalayas's API has drifted from the shape this adapter originally assumed
// (confirmed live, 2026-11-29): no `id` field (the old filter/externalId
// source), `locations` is now `locationRestrictions`, `publishedDate` is now
// `pubDate` and is a Unix epoch in SECONDS (not an ISO string — multiplying
// by 1000 is required or every job silently gets a 1970 postedAt), and
// `salaryCurrency` is now `currency`. `guid` is the stable per-job id AND
// already a full URL to the posting, so it also works as a URL fallback.
interface HimalayasJob {
  guid: string;
  title: string;
  excerpt: string;
  description: string;
  companyName: string;
  companyLogo: string;
  applicationLink: string;
  categories: string[];
  seniority: string[];
  locationRestrictions: string[];
  pubDate: number;
  minSalary?: number;
  maxSalary?: number;
  currency?: string;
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

      return data.jobs.filter(job => job.guid).map((job) => {
        const salary =
          job.minSalary && job.maxSalary
            ? `${job.currency || "$"}${job.minSalary.toLocaleString()} - ${job.currency || "$"}${job.maxSalary.toLocaleString()}`
            : undefined;

        return {
          source: "himalayas",
          externalId: job.guid,
          title: job.title || "Untitled role",
          company: job.companyName || "Unknown",
          url: job.applicationLink || job.guid,
          description: job.description || job.excerpt,
          location: job.locationRestrictions?.join(", ") || "Remote",
          salary,
          techStack: [...extractTechStack(job.description || ""), ...(job.categories || [])],
          level: job.seniority?.join(", "),
          postedAt: job.pubDate ? new Date(job.pubDate * 1000) : undefined,
        };
      });
    } catch {
      console.error("Himalayas fetch failed");
      return [];
    }
  },
};
