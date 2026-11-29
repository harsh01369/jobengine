import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// RemoteOK Tags — Fetches RemoteOK API with specific tech tag queries
// to supplement the main remoteok adapter which fetches the unfiltered feed.
// https://remoteok.com/api?tag=<tag>

interface RemoteOKJob {
  id: string;
  slug: string;
  url: string;
  title: string;
  company: string;
  company_logo: string;
  date: string;
  description: string;
  location: string;
  salary_min: number;
  salary_max: number;
  tags: string[];
}

const TAGS = ["react", "typescript", "python", "node"];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const dynamiteJobs: SourceAdapter = {
  name: "remoteok-tags",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];
    const seen = new Set<string>();

    for (const tag of TAGS) {
      try {
        const res = await fetch(`https://remoteok.com/api?tag=${tag}`, {
          headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          console.error(`RemoteOK tag=${tag} returned ${res.status}`);
          continue;
        }

        const raw = (await res.json()) as RemoteOKJob[];

        // First element is metadata, skip it
        const jobs = raw.slice(1);

        for (const job of jobs) {
          const jobId = String(job.id);

          // Deduplicate across tags
          if (seen.has(jobId)) continue;
          seen.add(jobId);

          const salary =
            job.salary_min && job.salary_max
              ? `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()}`
              : undefined;

          allJobs.push({
            source: "remoteok-tags",
            externalId: jobId,
            title: job.title || "Untitled role",
            company: job.company || "Unknown",
            url: job.url || `https://remoteok.com/remote-jobs/${job.slug}`,
            description: job.description || "",
            location: job.location || "Remote",
            salary,
            techStack: [...extractTechStack(job.description || ""), ...(job.tags || [])],
            postedAt: job.date ? new Date(job.date) : undefined,
          });
        }

        // Be polite: 500ms between tag fetches
        if (tag !== TAGS[TAGS.length - 1]) await delay(500);
      } catch (err) {
        console.error(`RemoteOK tag=${tag} fetch failed:`, err);
        continue;
      }
    }

    return allJobs;
  },
};
