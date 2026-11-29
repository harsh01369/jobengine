import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// JSearch via RapidAPI — Aggregates LinkedIn, Indeed, Glassdoor, ZipRecruiter
// Free tier: 200 requests/month
// Requires JSEARCH_RAPIDAPI_KEY env var

interface JSearchJob {
  job_id: string;
  employer_name: string;
  employer_logo: string;
  employer_website: string;
  job_title: string;
  job_apply_link: string;
  job_description: string;
  job_is_remote: boolean;
  job_city: string;
  job_state: string;
  job_country: string;
  job_posted_at_datetime_utc: string;
  job_min_salary: number | null;
  job_max_salary: number | null;
  job_salary_currency: string | null;
}

export const jsearch: SourceAdapter = {
  name: "jsearch",

  async fetch(): Promise<RawOpportunity[]> {
    const apiKey = process.env.JSEARCH_RAPIDAPI_KEY;
    if (!apiKey) {
      console.log("JSearch: No API key, skipping (set JSEARCH_RAPIDAPI_KEY)");
      return [];
    }

    // Smart query rotation: 2 queries per run to stay within 200 req/month free tier
    // 2 queries × 4 runs/day × 30 days = 240 req/month (safe with dedup)
    const QUERY_GROUPS = [
      ["react developer remote", "full stack developer remote UK"],
      ["typescript developer remote", "junior software engineer remote"],
      ["ai engineer remote", "node.js developer remote"],
      ["frontend developer remote UK", "software engineer remote entry level"],
    ];
    const groupIndex = Math.floor(new Date().getHours() / 6) % QUERY_GROUPS.length;
    const queries = QUERY_GROUPS[groupIndex];
    console.log(`JSearch: Using query group ${groupIndex}: ${queries.join(", ")}`);

    const allJobs: RawOpportunity[] = [];
    const seen = new Set<string>();

    for (const query of queries) {
      try {
        const res = await fetch(
          `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(query)}&num_pages=1&remote_jobs_only=true`,
          {
            headers: {
              "X-RapidAPI-Key": apiKey,
              "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
            },
          }
        );
        if (!res.ok) continue;
        const data = await res.json() as { data: JSearchJob[] };
        if (!data.data) continue;

        for (const job of data.data) {
          if (seen.has(job.job_id)) continue;
          seen.add(job.job_id);

          const salary =
            job.job_min_salary && job.job_max_salary
              ? `${job.job_salary_currency || "USD"} ${job.job_min_salary.toLocaleString()} - ${job.job_max_salary.toLocaleString()}`
              : undefined;

          allJobs.push({
            source: "jsearch",
            externalId: job.job_id,
            title: job.job_title || "Untitled role",
            company: job.employer_name || "Unknown",
            companyUrl: job.employer_website,
            url: job.job_apply_link,
            description: job.job_description || "",
            location: [job.job_city, job.job_state, job.job_country].filter(Boolean).join(", ") || "Remote",
            salary,
            techStack: extractTechStack(job.job_description || ""),
            postedAt: job.job_posted_at_datetime_utc ? new Date(job.job_posted_at_datetime_utc) : undefined,
          });
        }

        // Rate limit: wait between queries
        await new Promise(r => setTimeout(r, 1000));
      } catch {
        console.error(`JSearch query failed: ${query}`);
      }
    }

    return allJobs;
  },
};
