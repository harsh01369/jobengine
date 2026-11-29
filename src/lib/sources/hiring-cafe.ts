import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// HiringCafe: Defensive adapter that tries API first, then HTML scraping
// API structure is not fully documented, so this is extra resilient
//
// KNOWN BROKEN as of 2026-11-29: both the API and HTML search paths now
// return HTTP 403 with a Cloudflare "Just a moment..." bot-challenge page,
// confirmed by direct request. Same class of block as wellfound.ts; not
// fixable without a real browser/stealth layer this project doesn't have.

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

interface HiringCafeJob {
  id?: string | number;
  title?: string;
  company?: string;
  company_name?: string;
  location?: string;
  url?: string;
  link?: string;
  description?: string;
  posted_at?: string;
  created_at?: string;
  date?: string;
}

export const hiringCafe: SourceAdapter = {
  name: "hiring-cafe",

  async fetch(): Promise<RawOpportunity[]> {
    // Strategy 1: Try the JSON API
    try {
      const apiRes = await fetch(
        "https://hiring.cafe/api/jobs?query=remote+developer&limit=50",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (apiRes.ok) {
        const contentType = apiRes.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const data = await apiRes.json();

          // Handle different possible response shapes
          const items: HiringCafeJob[] = Array.isArray(data)
            ? data
            : Array.isArray(data?.jobs)
              ? data.jobs
              : Array.isArray(data?.results)
                ? data.results
                : Array.isArray(data?.data)
                  ? data.data
                  : [];

          if (items.length > 0) {
            return items
              .filter((job) => job.title)
              .map((job, idx) => ({
                source: "hiring-cafe",
                externalId: String(
                  job.id || `hc-api-${idx}`
                ),
                title: job.title || "Unknown Role",
                company:
                  job.company ||
                  job.company_name ||
                  "Unknown",
                url:
                  job.url ||
                  job.link ||
                  "https://hiring.cafe",
                description: (job.description || "").slice(
                  0,
                  5000
                ),
                location: job.location || "Remote",
                salary: undefined,
                techStack: extractTechStack(
                  `${job.title || ""} ${job.description || ""}`
                ),
                postedAt: job.posted_at || job.created_at || job.date
                  ? new Date(
                      (job.posted_at ||
                        job.created_at ||
                        job.date) as string
                    )
                  : undefined,
              }));
          }
        }
      }
    } catch {
      // API failed, try HTML scraping
    }

    // Strategy 2: Try HTML search page
    try {
      const htmlRes = await fetch(
        "https://hiring.cafe/search?q=remote+developer",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html,application/xhtml+xml",
          },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!htmlRes.ok) return [];
      const html = await htmlRes.text();

      const jobs: RawOpportunity[] = [];

      // Try JSON-LD structured data
      const jsonLdRegex =
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
      let ldMatch;

      while ((ldMatch = jsonLdRegex.exec(html)) !== null) {
        try {
          const data = JSON.parse(ldMatch[1]);
          const items = Array.isArray(data) ? data : [data];
          for (const item of items) {
            if (item["@type"] === "JobPosting" && item.title) {
              const desc = stripHtml(item.description || "");
              jobs.push({
                source: "hiring-cafe",
                externalId: `hc-ld-${jobs.length}`,
                title: item.title,
                company:
                  item.hiringOrganization?.name || "Unknown",
                url: item.url || "https://hiring.cafe",
                description: desc.slice(0, 5000),
                location:
                  item.jobLocation?.address?.addressLocality ||
                  "Remote",
                salary: undefined,
                techStack: extractTechStack(
                  `${item.title} ${desc}`
                ),
                postedAt: item.datePosted
                  ? new Date(item.datePosted)
                  : undefined,
              });
            }
          }
        } catch {
          // Malformed JSON-LD
        }
      }

      if (jobs.length > 0) return jobs;

      // Try parsing job card links from HTML
      const linkRegex =
        /<a[^>]*href="(\/jobs?\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      let linkMatch;
      const seen = new Set<string>();

      while ((linkMatch = linkRegex.exec(html)) !== null) {
        const href = linkMatch[1];
        const cardText = stripHtml(linkMatch[2]);

        if (seen.has(href) || cardText.length < 10) continue;
        seen.add(href);

        let title = cardText.slice(0, 200);
        let company = "Unknown";

        const atMatch = cardText.match(/^(.+?)\s+at\s+(.+)/i);
        if (atMatch) {
          title = atMatch[1].trim();
          company = atMatch[2].trim().split(/\s{2,}/)[0];
        }

        jobs.push({
          source: "hiring-cafe",
          externalId: `hc-html-${Buffer.from(href).toString("base64").slice(0, 32)}`,
          title,
          company,
          url: `https://hiring.cafe${href}`,
          description: cardText,
          location: "Remote",
          salary: undefined,
          techStack: extractTechStack(cardText),
          postedAt: new Date(),
        });
      }

      return jobs;
    } catch {
      console.error("HiringCafe fetch failed");
      return [];
    }
  },
};
