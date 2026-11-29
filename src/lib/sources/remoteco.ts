import { RawOpportunity, SourceAdapter } from "./types";

// DevITJobs: Free public API for developer/IT jobs
// Replaces Remote.co (dead, connection timeouts)
// https://devitjobs.com/api/jobslight
//
// KNOWN BROKEN as of 2026-11-29: this endpoint now 302-redirects to
// https://devitjobs.jobcopilot.com/signup — DevITJobs appears to have
// migrated/pivoted to a "JobCopilot" product behind a signup wall. `fetch`
// follows the redirect automatically, lands on an HTML page, and `res.json()`
// throws, landing in the catch block below. No working public API found.

interface DevITJob {
  _id: string;
  name: string;
  company: string;
  jobType: string;
  expLevel: string;
  annualSalaryFrom: number;
  annualSalaryTo: number;
  workplace: string;
  technologies: string[];
  metaCategory: string;
  redirectJobUrl: string;
}

export const remoteco: SourceAdapter = {
  name: "devitjobs",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://devitjobs.com/api/jobslight", {
        headers: {
          "User-Agent": "jobengine/0.1 (job-search-tool)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        console.error(`DevITJobs responded with ${res.status}`);
        return [];
      }

      const jobs: DevITJob[] = await res.json();

      if (!Array.isArray(jobs)) return [];

      return jobs
        .filter(
          (job) =>
            job.workplace &&
            job.workplace.toLowerCase().includes("remote")
        )
        .map((job) => {
          const salary = formatSalary(job.annualSalaryFrom, job.annualSalaryTo);

          return {
            source: "devitjobs",
            externalId: job._id,
            title: job.name || "Untitled role",
            company: job.company || "Unknown",
            url: job.redirectJobUrl || `https://devitjobs.com/jobs/${job._id}`,
            description: "",
            location: job.workplace || "Remote",
            salary,
            techStack: Array.isArray(job.technologies) ? job.technologies : [],
            level: job.expLevel || undefined,
          };
        });
    } catch {
      console.error("DevITJobs fetch failed");
      return [];
    }
  },
};

function formatSalary(from: number, to: number): string | undefined {
  if (!from && !to) return undefined;
  if (from && to) return `${from.toLocaleString()}–${to.toLocaleString()}`;
  if (from) return `From ${from.toLocaleString()}`;
  return `Up to ${to.toLocaleString()}`;
}
