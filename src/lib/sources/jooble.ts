import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Jooble — Free API key, massive aggregator (68+ countries)
// https://jooble.org/api/about — POST with API key in URL path
// Free tier: 500 requests/day

interface JoobleJob {
  title: string;
  location: string;
  snippet: string;
  salary: string;
  source: string;
  type: string;
  link: string;
  company: string;
  updated: string;
  id: string;
}

interface JoobleResponse {
  totalCount: number;
  jobs: JoobleJob[];
}

export const jooble: SourceAdapter = {
  name: "jooble",

  async fetch(): Promise<RawOpportunity[]> {
    const apiKey = process.env.JOOBLE_API_KEY;
    if (!apiKey) {
      console.log("Jooble: skipping (no JOOBLE_API_KEY)");
      return [];
    }

    const allJobs: RawOpportunity[] = [];
    const queries = [
      "React developer remote",
      "TypeScript developer remote",
      "Full stack developer remote",
      "Next.js developer remote",
      "Node.js developer remote",
      "Frontend developer remote",
      "AI engineer remote",
    ];

    for (const keywords of queries) {
      try {
        const res = await fetch(`https://jooble.org/api/${apiKey}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "jobengine/0.1 (job-search-tool)",
          },
          body: JSON.stringify({
            keywords,
            location: "",
            page: 1,
          }),
        });

        if (!res.ok) continue;
        const data = (await res.json()) as JoobleResponse;

        for (const job of data.jobs || []) {
          // Filter for remote-ish jobs
          const loc = (job.location || "").toLowerCase();
          const title = (job.title || "").toLowerCase();
          const isRemote =
            loc.includes("remote") ||
            loc === "" ||
            title.includes("remote");

          if (!isRemote) continue;

          allJobs.push({
            source: "jooble",
            externalId: job.id || job.link,
            title: job.title || "Untitled role",
            company: job.company || "Unknown",
            url: job.link,
            description: job.snippet || "",
            location: job.location || "Remote",
            salary: job.salary || undefined,
            techStack: extractTechStack(
              `${job.title} ${job.snippet || ""}`
            ),
            postedAt: job.updated ? new Date(job.updated) : undefined,
          });
        }
      } catch {
        console.error(`Jooble fetch failed for: ${keywords}`);
      }
    }

    // Deduplicate by externalId
    const seen = new Set<string>();
    return allJobs.filter((job) => {
      if (seen.has(job.externalId)) return false;
      seen.add(job.externalId);
      return true;
    });
  },
};
