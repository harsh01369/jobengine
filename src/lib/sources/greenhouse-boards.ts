import { createHash } from "crypto";
import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Greenhouse ATS Aggregator — Fetches jobs from popular startup Greenhouse boards
// Each company has a public board at boards-api.greenhouse.io

interface GreenhouseJob {
  id: number;
  title: string;
  location: { name: string };
  absolute_url: string;
  departments: { name: string }[];
  offices: { name: string }[];
  updated_at: string;
}

interface GreenhouseBoardResponse {
  jobs: GreenhouseJob[];
}

const GREENHOUSE_COMPANIES = [
  "airbnb", "cloudflare", "datadog", "figma", "gitlab",
  "hashicorp", "hubspot", "intercom", "notion", "okta",
  "pagerduty", "plaid", "postman", "retool", "rippling",
  "segment", "snyk", "sourcegraph", "spotify", "square",
  "stripe", "supabase", "twilio", "vercel", "zapier",
  "airtable", "asana", "brex", "cockroachlabs", "confluent",
];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Tech-related title keywords for filtering
const TECH_TITLE_RE =
  /engineer|developer|devops|sre|infrastructure|platform|frontend|backend|fullstack|full.stack|data|cloud|security|architect|ml\b|ai\b|machine.learn/i;

export const greenhouseBoards: SourceAdapter = {
  name: "greenhouse-boards",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    const seen = new Set<string>();

    for (const slug of GREENHOUSE_COMPANIES) {
      try {
        const res = await fetch(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!res.ok) {
          await delay(300);
          continue;
        }

        const data = (await res.json()) as GreenhouseBoardResponse;
        if (!data.jobs || !Array.isArray(data.jobs)) {
          await delay(300);
          continue;
        }

        for (const job of data.jobs) {
          // Filter for tech roles
          if (!TECH_TITLE_RE.test(job.title)) continue;

          // Stable externalId from absolute_url (survives job re-posts with new numeric IDs)
          const stableId = job.absolute_url
            ? `gh-${createHash("md5").update(job.absolute_url.toLowerCase().replace(/\/+$/, "")).digest("hex").slice(0, 16)}`
            : `gh-${slug}-${job.id}`;

          if (seen.has(stableId)) continue;
          seen.add(stableId);

          const deptNames = (job.departments || [])
            .map((d) => d.name)
            .join(", ");
          const locationName = job.location?.name || "Remote";

          allJobs.push({
            source: "greenhouse-boards",
            externalId: stableId,
            title: job.title,
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            url: job.absolute_url,
            description: deptNames,
            location: locationName,
            salary: undefined,
            techStack: extractTechStack(`${job.title} ${deptNames}`),
            postedAt: job.updated_at ? new Date(job.updated_at) : undefined,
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
