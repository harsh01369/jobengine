import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Reed.co.uk — UK's largest job board, free API
// https://www.reed.co.uk/developers/jobseeker
// Requires REED_API_KEY (Basic auth)

interface ReedJob {
  jobId: number;
  employerName: string;
  jobTitle: string;
  jobDescription: string;
  locationName: string;
  minimumSalary: number | null;
  maximumSalary: number | null;
  currency: string | null;
  jobUrl: string;
  datePosted: string;
}

export const reed: SourceAdapter = {
  name: "reed",

  async fetch(): Promise<RawOpportunity[]> {
    const apiKey = process.env.REED_API_KEY;
    if (!apiKey) {
      console.log("Reed: No API key, skipping (set REED_API_KEY)");
      return [];
    }

    const auth = Buffer.from(`${apiKey}:`).toString("base64");
    const queries = [
      "react developer",
      "full stack developer",
      "javascript developer",
      "node.js developer",
      "ai engineer",
      "frontend developer",
      "typescript developer",
    ];

    const allJobs: RawOpportunity[] = [];
    const seen = new Set<number>();

    for (const query of queries) {
      try {
        const url = `https://www.reed.co.uk/api/1.0/search?keywords=${encodeURIComponent(query)}&resultsToTake=25&resultsToSkip=0`;
        const res = await fetch(url, {
          headers: {
            Authorization: `Basic ${auth}`,
            "User-Agent": "jobengine/0.1 (job-search-tool)",
          },
        });
        if (!res.ok) continue;
        const data = await res.json() as { results: ReedJob[] };

        for (const job of data.results || []) {
          if (seen.has(job.jobId)) continue;
          seen.add(job.jobId);

          const salary =
            job.minimumSalary && job.maximumSalary
              ? `GBP ${job.minimumSalary.toLocaleString()} - ${job.maximumSalary.toLocaleString()}`
              : undefined;

          allJobs.push({
            source: "reed",
            externalId: String(job.jobId),
            title: job.jobTitle || "Untitled role",
            company: job.employerName || "Unknown",
            url: job.jobUrl || `https://www.reed.co.uk/jobs/${job.jobId}`,
            description: job.jobDescription || "",
            location: job.locationName || "UK",
            salary,
            techStack: extractTechStack(job.jobDescription || ""),
            postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
          });
        }

        await new Promise(r => setTimeout(r, 500));
      } catch {
        console.error(`Reed fetch failed: ${query}`);
      }
    }

    return allJobs;
  },
};
