import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Adzuna — Aggregator with free API (5000 calls/month)
// Covers: UK, US, Canada, Australia, Germany, France, Netherlands, India, etc.
// Requires ADZUNA_APP_ID and ADZUNA_APP_KEY

interface AdzunaJob {
  id: string;
  title: string;
  description: string;
  redirect_url: string;
  created: string;
  company: { display_name: string };
  location: { display_name: string; area: string[] };
  salary_min?: number;
  salary_max?: number;
  category: { label: string };
}

const COUNTRIES = [
  { code: "gb", label: "UK" },
  { code: "us", label: "US" },
  { code: "ca", label: "Canada" },
  { code: "au", label: "Australia" },
  { code: "de", label: "Germany" },
  { code: "nl", label: "Netherlands" },
  { code: "fr", label: "France" },
];

export const adzuna: SourceAdapter = {
  name: "adzuna",

  async fetch(): Promise<RawOpportunity[]> {
    const appId = process.env.ADZUNA_APP_ID;
    const appKey = process.env.ADZUNA_APP_KEY;
    if (!appId || !appKey) {
      console.log("Adzuna: No API keys, skipping (set ADZUNA_APP_ID + ADZUNA_APP_KEY)");
      return [];
    }

    const allJobs: RawOpportunity[] = [];
    const seen = new Set<string>();
    const queries = ["react developer remote", "full stack remote", "node.js developer remote"];

    for (const country of COUNTRIES) {
      for (const query of queries) {
        try {
          const url = `https://api.adzuna.com/v1/api/jobs/${country.code}/search/1?app_id=${appId}&app_key=${appKey}&what=${encodeURIComponent(query)}&results_per_page=20&content-type=application/json`;
          const res = await fetch(url, {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
          });
          if (!res.ok) continue;
          const data = await res.json() as { results: AdzunaJob[] };

          for (const job of data.results || []) {
            // Deduplicate: same job ID can appear across multiple queries
            const dedupeKey = `${country.code}-${job.id}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            // Also deduplicate by title+company (same listing, different IDs)
            const titleKey = `${country.code}-${(job.company?.display_name || "").toLowerCase()}-${(job.title || "").toLowerCase().slice(0, 80)}`;
            if (seen.has(titleKey)) continue;
            seen.add(titleKey);

            const salary =
              job.salary_min && job.salary_max
                ? `${country.code === "gb" ? "GBP" : country.code === "us" ? "USD" : "EUR"} ${Math.round(job.salary_min).toLocaleString()} - ${Math.round(job.salary_max).toLocaleString()}`
                : undefined;

            allJobs.push({
              source: `adzuna-${country.code}`,
              externalId: String(job.id),
              title: job.title || "Untitled role",
              company: job.company?.display_name || "Unknown",
              url: job.redirect_url,
              description: job.description || "",
              location: job.location?.display_name || country.label,
              salary,
              techStack: extractTechStack(job.description || ""),
              postedAt: job.created ? new Date(job.created) : undefined,
            });
          }

          await new Promise(r => setTimeout(r, 500));
        } catch {
          console.error(`Adzuna fetch failed: ${country.code} / ${query}`);
        }
      }
    }

    return allJobs;
  },
};
