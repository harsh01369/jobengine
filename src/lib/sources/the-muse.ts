import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// The Muse: Free public API, no auth required
// Unfiltered endpoint: https://www.themuse.com/api/public/jobs?page=0&descending=true
// Category/level filters return 0 results as of 2026-03, so we fetch unfiltered and filter in code.
//
// KNOWN BROKEN as of 2026-11-29: this endpoint now returns an HTTP 404 (an
// actual Next.js error page, not an empty JSON result) for every page and
// every path variant tried (/api/public/jobs, /api/public/v2/jobs). The
// main site itself is still up, so The Muse appears to have discontinued
// or relocated this public API without a redirect. No working alternative
// endpoint found.

interface MuseJob {
  id: number;
  name: string;
  type: string;
  contents: string;
  publication_date: string;
  refs: { landing_page: string };
  company: {
    name: string;
  };
  locations: { name: string }[];
  levels: { name: string }[];
  categories: { name: string }[];
}

interface MuseResponse {
  results: MuseJob[];
  page: number;
  page_count: number;
}

const TECH_TITLE_KEYWORDS = [
  "developer",
  "engineer",
  "react",
  "typescript",
  "node",
  "python",
  "software",
  "frontend",
  "front-end",
  "front end",
  "backend",
  "back-end",
  "back end",
  "fullstack",
  "full-stack",
  "full stack",
  "devops",
  "data",
  "ai",
  "ml",
  "machine learning",
  "design",
  "ux",
  "ui",
  "cloud",
  "infrastructure",
  "platform",
  "sre",
  "security",
  "qa",
  "test",
  "automation",
];

function isTechRole(job: MuseJob): boolean {
  const text = `${job.name} ${job.contents}`.toLowerCase();
  return TECH_TITLE_KEYWORDS.some((kw) => text.includes(kw));
}

function isRemoteFriendly(job: MuseJob): boolean {
  const locations = job.locations?.map((l) => l.name) || [];
  if (locations.length === 0) return true;
  const joined = locations.join(" ").toLowerCase();
  return (
    joined.includes("remote") ||
    joined.includes("flexible") ||
    joined.includes("anywhere")
  );
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const theMuse: SourceAdapter = {
  name: "the-muse",

  async fetch(): Promise<RawOpportunity[]> {
    const seen = new Set<number>();
    const allJobs: RawOpportunity[] = [];
    const MAX_PAGE = 4; // pages 0-4

    for (let page = 0; page <= MAX_PAGE; page++) {
      try {
        const res = await fetch(
          `https://www.themuse.com/api/public/jobs?page=${page}&descending=true`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );

        if (!res.ok) {
          console.error(`The Muse page ${page} returned ${res.status}`);
          break;
        }

        const data = (await res.json()) as MuseResponse;
        if (!data.results?.length) break;

        for (const job of data.results) {
          // Deduplicate by job id
          if (seen.has(job.id)) continue;
          seen.add(job.id);

          if (!isRemoteFriendly(job)) continue;
          if (!isTechRole(job)) continue;

          const locationStr =
            job.locations?.map((l) => l.name).join(", ") || "";

          allJobs.push({
            source: "the-muse",
            externalId: String(job.id),
            title: job.name || "Untitled role",
            company: job.company?.name || "Unknown",
            url:
              job.refs?.landing_page ||
              `https://www.themuse.com/jobs/${job.id}`,
            description: job.contents || "",
            location: locationStr || "Remote",
            level: job.levels?.[0]?.name,
            techStack: extractTechStack(job.contents || ""),
            postedAt: job.publication_date
              ? new Date(job.publication_date)
              : undefined,
          });
        }

        // Be polite: 300ms between page requests
        if (page < MAX_PAGE) await delay(300);
      } catch (err) {
        console.error(`The Muse fetch failed on page ${page}:`, err);
        break;
      }
    }

    return allJobs;
  },
};
