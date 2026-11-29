import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Himalayas Extended: Fetches pages 1-5 (offset 50-250) from Himalayas API
// to supplement the main himalayas adapter which only fetches page 0.
// https://himalayas.app/jobs/api
//
// NOTE: despite the file name and export, this has nothing to do with
// nodesk.co — it's a second Himalayas pagination pass (same as the file's
// own header always said). Kept as-is rather than renamed/removed to avoid
// touching index.ts's import graph in an otherwise-unrelated bug fix; worth
// a real rename in a follow-up pass.
//
// Field names below were fixed 2026-11-29 to match Himalayas's actual live
// API shape (see himalayas.ts for the same fix and full explanation) — this
// file was a copy of the main adapter and had drifted identically out of
// sync, filtering out every single job via `job.id`, which no longer exists.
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

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const nodesk: SourceAdapter = {
  name: "himalayas-extended",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    const offsets = [50, 100, 150, 200, 250]; // pages 1-5

    for (const offset of offsets) {
      try {
        const res = await fetch(
          `https://himalayas.app/jobs/api?limit=50&offset=${offset}`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!res.ok) {
          console.error(`Himalayas extended offset ${offset} returned ${res.status}`);
          break;
        }

        const data = (await res.json()) as { jobs: HimalayasJob[] };
        if (!data.jobs?.length) break;

        for (const job of data.jobs.filter(j => j.guid)) {
          const salary =
            job.minSalary && job.maxSalary
              ? `${job.currency || "$"}${job.minSalary.toLocaleString()} - ${job.currency || "$"}${job.maxSalary.toLocaleString()}`
              : undefined;

          allJobs.push({
            source: "himalayas-extended",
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
          });
        }

        // Be polite: 300ms between page requests
        if (offset < 250) await delay(300);
      } catch (err) {
        console.error(`Himalayas extended fetch failed at offset ${offset}:`, err);
        break;
      }
    }

    return allJobs;
  },
};
