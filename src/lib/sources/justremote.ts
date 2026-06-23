import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// JustRemote — HTML scraper (RSS feeds were removed)
// Extracts job data from window.__PRELOADED_STATE__ JSON embedded in HTML
// https://justremote.co/remote-developer-jobs

const TECH_CATEGORIES = new Set([
  "developer",
  "devops",
  "design",
  "data",
  "engineering",
  "qa",
  "product",
  "cyber-security",
]);

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0";

interface JustRemoteJob {
  id: number;
  title: string;
  company_name: string;
  job_type: string;
  date: string;
  category: string;
  href: string;
  remote_type: string;
  job_country: string;
  is_active: boolean;
}

export const justremote: SourceAdapter = {
  name: "justremote",

  async fetch(): Promise<RawOpportunity[]> {
    const pages = [
      "https://justremote.co/remote-developer-jobs",
      "https://justremote.co/remote-design-jobs",
      "https://justremote.co/remote-devops-jobs",
    ];

    const allJobs: RawOpportunity[] = [];

    for (const pageUrl of pages) {
      try {
        const res = await fetch(pageUrl, {
          headers: {
            "User-Agent": USER_AGENT,
            Accept: "text/html",
          },
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) continue;
        const html = await res.text();

        // Extract the __PRELOADED_STATE__ JSON from the HTML
        const stateMatch = html.match(
          /window\.__PRELOADED_STATE__\s*=\s*({[\s\S]*?})\s*;?\s*<\/script>/
        );
        if (!stateMatch) continue;

        const state = JSON.parse(stateMatch[1]);
        const jobs: JustRemoteJob[] = state?.jobsState?.entity?.all;
        if (!Array.isArray(jobs)) continue;

        for (const job of jobs) {
          // Only active jobs
          if (!job.is_active) continue;

          // Only tech-relevant categories
          if (!TECH_CATEGORIES.has(job.category)) continue;

          if (!job.title || !job.href) continue;

          const url = `https://justremote.co/${job.href}`;

          allJobs.push({
            source: "justremote",
            externalId: String(job.id),
            title: job.title,
            company: job.company_name || "Unknown",
            url,
            description: "",
            location: job.remote_type || "Remote",
            techStack: extractTechStack(job.title),
            postedAt: job.date ? parseJustRemoteDate(job.date) : undefined,
          });
        }
      } catch {
        console.error(`JustRemote fetch failed for: ${pageUrl}`);
      }
    }

    // Deduplicate (same job can appear in multiple category pages)
    const seen = new Set<string>();
    return allJobs.filter((job) => {
      if (seen.has(job.externalId)) return false;
      seen.add(job.externalId);
      return true;
    });
  },
};

/** Parse JustRemote date strings like "03 Mar" into a Date for the current year */
function parseJustRemoteDate(dateStr: string): Date | undefined {
  try {
    const year = new Date().getFullYear();
    const parsed = new Date(`${dateStr} ${year}`);
    if (isNaN(parsed.getTime())) return undefined;

    // If parsed date is in the future, it was probably from last year
    if (parsed > new Date()) {
      parsed.setFullYear(year - 1);
    }

    return parsed;
  } catch {
    return undefined;
  }
}
