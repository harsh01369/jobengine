import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// TopStartups.io — Scrape remote engineering jobs
// HTML parsing is fragile; returns [] gracefully on failure

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 100);
  }
}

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

export const topStartups: SourceAdapter = {
  name: "topstartups",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://topstartups.io/jobs/?job_location=Remote&job_type=Engineering",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html,application/xhtml+xml",
          },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!res.ok) return [];
      const html = await res.text();

      const jobs: RawOpportunity[] = [];

      // Strategy 1: Look for job card patterns in HTML
      // TopStartups uses structured job cards with company, title, location
      // Try multiple regex patterns to be resilient to layout changes

      // Pattern: look for job listing links with href containing /startup-jobs/ or /jobs/
      const jobCardRegex =
        /<a[^>]*href="(\/[^"]*jobs?[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
      let match;
      const seen = new Set<string>();

      while ((match = jobCardRegex.exec(html)) !== null) {
        const href = match[1];
        const cardHtml = match[2];
        const cardText = stripHtml(cardHtml);

        if (seen.has(href) || cardText.length < 10) continue;
        seen.add(href);

        // Try to extract title and company from card text
        // Cards often have structure like "Title at Company" or "Company - Title"
        let title = cardText.slice(0, 200);
        let company = "Unknown";

        const atMatch = cardText.match(/^(.+?)\s+at\s+(.+)/i);
        const dashMatch = cardText.match(/^(.+?)\s*[-–—]\s*(.+)/);

        if (atMatch) {
          title = atMatch[1].trim();
          company = atMatch[2].trim().split(/\s{2,}/)[0]; // Take first part
        } else if (dashMatch) {
          company = dashMatch[1].trim();
          title = dashMatch[2].trim();
        }

        if (title.length < 5) continue;

        const url = href.startsWith("http")
          ? href
          : `https://topstartups.io${href}`;

        jobs.push({
          source: "topstartups",
          externalId: `ts-${urlToId(url)}`,
          title,
          company,
          url,
          description: cardText,
          location: "Remote",
          salary: undefined,
          techStack: extractTechStack(cardText),
          postedAt: undefined,
        });
      }

      // Strategy 2: Try JSON-LD structured data if present
      if (jobs.length === 0) {
        const jsonLdRegex =
          /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
        let ldMatch;

        while ((ldMatch = jsonLdRegex.exec(html)) !== null) {
          try {
            const data = JSON.parse(ldMatch[1]);
            const items = Array.isArray(data) ? data : [data];
            for (const item of items) {
              if (
                item["@type"] === "JobPosting" &&
                item.title
              ) {
                const company =
                  item.hiringOrganization?.name || "Unknown";
                const desc = stripHtml(item.description || "");
                jobs.push({
                  source: "topstartups",
                  externalId: `ts-ld-${jobs.length}`,
                  title: item.title,
                  company,
                  url: item.url || "https://topstartups.io/jobs/",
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
            // Malformed JSON-LD, skip
          }
        }
      }

      return jobs;
    } catch {
      console.error("TopStartups fetch failed");
      return [];
    }
  },
};
