import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Ashby ATS Aggregator — Fetches jobs from popular startup Ashby boards
// Each company has a public posting API at api.ashbyhq.com/posting-api/job-board/{slug}

interface AshbyJob {
  id: string;
  title: string;
  location: string;
  department: string;
  employmentType: string;
  publishedAt: string;
  jobUrl: string;
}

interface AshbyBoardResponse {
  jobs?: AshbyJob[];
}

const ASHBY_COMPANIES = [
  "linear", "vercel", "notion", "ramp", "mercury",
  "retool", "livekit", "clerk", "resend", "cal",
  "inngest", "mintlify", "trigger", "unkey", "dub",
];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Tech-related title keywords for filtering
const TECH_TITLE_RE =
  /engineer|developer|devops|sre|infrastructure|platform|frontend|backend|fullstack|full.stack|data|cloud|security|architect|ml\b|ai\b|machine.learn/i;

export const ashbyBoards: SourceAdapter = {
  name: "ashby-boards",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];

    for (const slug of ASHBY_COMPANIES) {
      try {
        const res = await fetch(
          `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
          {
            headers: {
              "User-Agent": "jobengine/0.1 (job-search-tool)",
            },
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!res.ok) {
          await delay(300);
          continue;
        }

        const data = (await res.json()) as AshbyBoardResponse;
        if (!data.jobs || !Array.isArray(data.jobs)) {
          await delay(300);
          continue;
        }

        for (const job of data.jobs) {
          // Filter for tech roles
          if (!TECH_TITLE_RE.test(job.title)) continue;

          const description = [job.department, job.employmentType]
            .filter(Boolean)
            .join(", ");

          allJobs.push({
            source: "ashby-boards",
            externalId: `ashby-${slug}-${job.id}`,
            title: job.title,
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            url: job.jobUrl,
            description,
            location: job.location || "Remote",
            salary: undefined,
            techStack: extractTechStack(
              `${job.title} ${description}`
            ),
            postedAt: job.publishedAt
              ? new Date(job.publishedAt)
              : undefined,
          });
        }

        await delay(300);
      } catch {
        // Skip failed companies
        await delay(300);
        continue;
      }
    }

    return allJobs;
  },
};
