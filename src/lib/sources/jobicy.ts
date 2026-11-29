import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Jobicy — Free API, remote jobs with good international coverage
// https://jobicy.com/api/v2/remote-jobs

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  companyLogo: string;
  jobIndustry: string[];
  jobType: string[];
  jobGeo: string;
  jobLevel: string;
  jobExcerpt: string;
  jobDescription: string;
  pubDate: string;
  annualSalaryMin?: number;
  annualSalaryMax?: number;
  salaryCurrency?: string;
}

export const jobicy: SourceAdapter = {
  name: "jobicy",

  async fetch(): Promise<RawOpportunity[]> {
    const industries = ["dev-engineering", "data-science"];
    const allJobs: RawOpportunity[] = [];

    for (const industry of industries) {
      try {
        const res = await fetch(
          `https://jobicy.com/api/v2/remote-jobs?count=50&industry=${industry}`,
          { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
        );
        if (!res.ok) continue;
        const data = await res.json() as { jobs: JobicyJob[] };

        for (const job of data.jobs) {
          const salary =
            job.annualSalaryMin && job.annualSalaryMax
              ? `${job.salaryCurrency || "USD"} ${job.annualSalaryMin.toLocaleString()} - ${job.annualSalaryMax.toLocaleString()}`
              : undefined;

          allJobs.push({
            source: "jobicy",
            externalId: String(job.id),
            title: job.jobTitle || "Untitled role",
            company: job.companyName || "Unknown",
            url: job.url,
            description: job.jobDescription || job.jobExcerpt,
            location: job.jobGeo || "Remote",
            salary,
            techStack: extractTechStack(job.jobDescription || ""),
            level: job.jobLevel,
            postedAt: job.pubDate ? new Date(job.pubDate) : undefined,
          });
        }
      } catch {
        console.error(`Jobicy fetch failed for industry: ${industry}`);
      }
    }

    return allJobs;
  },
};