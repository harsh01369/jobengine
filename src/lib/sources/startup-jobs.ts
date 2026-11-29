import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// The Muse Extended: Fetches pages 5-14 from The Muse public API
// to supplement the main the-muse adapter which fetches pages 0-4.
// https://www.themuse.com/api/public/jobs?page=N&descending=true
//
// NOTE: despite the file name and export, this has nothing to do with
// startupjobs.pro or similar — it's a second The Muse pagination pass.
// Kept as-is rather than renamed to avoid touching index.ts's import graph
// in an otherwise-unrelated bug fix; worth a real rename in a follow-up.
//
// KNOWN BROKEN as of 2026-11-29: shares the exact same root cause as
// the-muse.ts — the public API now 404s entirely. See that file for the
// full verification notes.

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

export const startupJobs: SourceAdapter = {
  name: "the-muse-extended",

  async fetch(): Promise<RawOpportunity[]> {
    const seen = new Set<number>();
    const allJobs: RawOpportunity[] = [];
    const START_PAGE = 5;
    const END_PAGE = 14;

    for (let page = START_PAGE; page <= END_PAGE; page++) {
      try {
        const res = await fetch(
          `https://www.themuse.com/api/public/jobs?page=${page}&descending=true`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );

        if (!res.ok) {
          console.error(`The Muse extended page ${page} returned ${res.status}`);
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
            source: "the-muse-extended",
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
        if (page < END_PAGE) await delay(300);
      } catch (err) {
        console.error(`The Muse extended fetch failed on page ${page}:`, err);
        break;
      }
    }

    return allJobs;
  },
};