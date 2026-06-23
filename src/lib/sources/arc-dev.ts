import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Arc.dev — Remote developer jobs marketplace
// Scrapes job listings from arc.dev/remote-jobs

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.slice(0, 100);
  }
}

export const arcDev: SourceAdapter = {
  name: "arc-dev",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://arc.dev/remote-jobs?page=1", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.error(`  arc-dev: HTTP ${res.status}`);
        return [];
      }

      const html = await res.text();
      const results: RawOpportunity[] = [];
      const seen = new Set<string>();

      // Try JSON-LD structured data first
      const jsonLdMatches = html.matchAll(
        /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
      );
      for (const m of jsonLdMatches) {
        try {
          const data = JSON.parse(m[1]);
          const postings = Array.isArray(data)
            ? data
            : data["@type"] === "ItemList" && data.itemListElement
              ? data.itemListElement
              : data["@type"] === "JobPosting"
                ? [data]
                : [];

          for (const posting of postings) {
            const job = posting.item || posting;
            if (job["@type"] !== "JobPosting") continue;

            const url = job.url || "";
            if (!url || seen.has(url)) continue;
            seen.add(url);

            const title = job.title || "";
            const company =
              job.hiringOrganization?.name || "Unknown";
            const description = job.description || "";
            const location =
              job.jobLocation?.address?.addressLocality ||
              job.jobLocationType ||
              "Remote";

            results.push({
              source: "arc-dev",
              externalId: `arc-${urlToId(url)}`,
              title,
              company,
              url: url.startsWith("http") ? url : `https://arc.dev${url}`,
              description: stripHtml(description),
              location,
              techStack: extractTechStack(description),
              postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
            });
          }
        } catch {
          // JSON-LD parse failed, continue
        }
      }

      // Fallback: parse job cards from HTML
      if (results.length === 0) {
        // Look for job listing links with common patterns
        const jobCardRegex =
          /<a[^>]+href="(\/remote-jobs\/[^"]+)"[^>]*>[\s\S]*?<\/a>/gi;
        let match;
        while ((match = jobCardRegex.exec(html)) !== null) {
          const jobUrl = `https://arc.dev${match[1]}`;
          if (seen.has(jobUrl)) continue;
          seen.add(jobUrl);

          const cardHtml = match[0];
          const titleMatch = cardHtml.match(
            /<(?:h[234]|span|div)[^>]*class="[^"]*(?:title|name)[^"]*"[^>]*>([^<]+)/i
          );
          const companyMatch = cardHtml.match(
            /<(?:span|div|p)[^>]*class="[^"]*company[^"]*"[^>]*>([^<]+)/i
          );
          const title = titleMatch ? titleMatch[1].trim() : extractTextFromHtml(cardHtml);

          if (!title) continue;

          results.push({
            source: "arc-dev",
            externalId: `arc-${urlToId(jobUrl)}`,
            title,
            company: companyMatch ? companyMatch[1].trim() : "Unknown",
            url: jobUrl,
            description: "",
            location: "Remote",
            techStack: extractTechStack(cardHtml),
          });
        }

        // Broader fallback: any link that looks like a job
        if (results.length === 0) {
          const linkRegex = /<a[^>]+href="([^"]*remote-jobs[^"]*)"[^>]*>([^<]+)<\/a>/gi;
          while ((match = linkRegex.exec(html)) !== null) {
            const href = match[1];
            const text = match[2].trim();
            const fullUrl = href.startsWith("http") ? href : `https://arc.dev${href}`;
            if (seen.has(fullUrl) || text.length < 5) continue;
            seen.add(fullUrl);

            results.push({
              source: "arc-dev",
              externalId: `arc-${urlToId(fullUrl)}`,
              title: text,
              company: "Unknown",
              url: fullUrl,
              description: "",
              location: "Remote",
              techStack: extractTechStack(text),
            });
          }
        }
      }

      console.log(`  arc-dev: found ${results.length} jobs from HTML`);
      return results;
    } catch {
      console.error("ArcDev fetch failed");
      return [];
    }
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function extractTextFromHtml(html: string): string {
  const text = stripHtml(html);
  return text.slice(0, 200);
}
