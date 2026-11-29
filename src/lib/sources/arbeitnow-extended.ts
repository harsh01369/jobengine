import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Arbeitnow Extended — Fetches pages 2-5 from Arbeitnow API
// to supplement the main arbeitnow adapter which fetches pages 1-3.
// https://www.arbeitnow.com/api/job-board-api?page=N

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

const TECH_KEYWORDS = [
  "developer",
  "engineer",
  "react",
  "typescript",
  "node",
  "python",
  "software",
  "frontend",
  "front-end",
  "backend",
  "back-end",
  "fullstack",
  "full-stack",
  "full stack",
  "devops",
  "data",
  "ai",
  "ml",
  "machine learning",
  "cloud",
  "infrastructure",
  "platform",
  "sre",
  "security",
  "qa",
  "automation",
];

function isTechRole(job: ArbeitnowJob): boolean {
  const text = `${job.title} ${job.description}`.toLowerCase();
  return TECH_KEYWORDS.some((kw) => text.includes(kw));
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const arbeitnowExtended: SourceAdapter = {
  name: "arbeitnow-extended",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    const START_PAGE = 4;
    const END_PAGE = 8;

    for (let page = START_PAGE; page <= END_PAGE; page++) {
      try {
        const res = await fetch(
          `https://www.arbeitnow.com/api/job-board-api?page=${page}`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );

        if (!res.ok) {
          console.error(`Arbeitnow extended page ${page} returned ${res.status}`);
          break;
        }

        const data = (await res.json()) as { data: ArbeitnowJob[] };
        if (!data.data?.length) break;

        for (const job of data.data) {
          if (!job.remote) continue; // only remote jobs
          if (!isTechRole(job)) continue; // only tech roles

          allJobs.push({
            source: "arbeitnow-extended",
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

        // Be polite: 300ms between page requests
        if (page < END_PAGE) await delay(300);
      } catch (err) {
        console.error(`Arbeitnow extended fetch failed on page ${page}:`, err);
        break;
      }
    }

    return allJobs;
  },
};
