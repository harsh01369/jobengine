import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// CrunchBoard: TechCrunch job board for tech/startup roles
// Scrapes job listings from crunchboard.com
//
// KNOWN BROKEN as of 2026-11-29: returns HTTP 403 with Cloudflare's "CNAME
// Cross-User Banned" error page, confirmed by direct request. This means
// Cloudflare has banned the site's own CNAME/hosting setup — the site
// appears to be down for everyone, not specifically blocking us.

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.slice(0, 100);
  }
}

export const crunchBoard: SourceAdapter = {
  name: "crunchboard",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://www.crunchboard.com/jobs", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.error(`  crunchboard: HTTP ${res.status}`);
        return [];
      }

      const html = await res.text();
      const results: RawOpportunity[] = [];
      const seen = new Set<string>();

      // Try JSON-LD structured data
      const jsonLdMatches = html.matchAll(
        /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
      );
      for (const m of jsonLdMatches) {
        try {
          const data = JSON.parse(m[1]);
          const postings = Array.isArray(data)
            ? data.filter((d: { "@type"?: string }) => d["@type"] === "JobPosting")
            : data["@type"] === "JobPosting"
              ? [data]
              : [];

          for (const job of postings) {
            const url = job.url || "";
            if (!url || seen.has(url)) continue;
            seen.add(url);

            results.push({
              source: "crunchboard",
              externalId: `cb-${urlToId(url)}`,
              title: job.title || "",
              company: job.hiringOrganization?.name || "Unknown",
              url,
              description: stripHtml(job.description || ""),
              location:
                job.jobLocation?.address?.addressLocality || "Unknown",
              techStack: extractTechStack(job.description || ""),
              postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
            });
          }
        } catch {
          // JSON-LD parse failed
        }
      }

      // Fallback: parse job listing links
      // CrunchBoard uses /jobs/<id> pattern
      const jobLinkRegex =
        /<a[^>]+href="((?:https?:\/\/(?:www\.)?crunchboard\.com)?\/jobs\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
      let match;
      while ((match = jobLinkRegex.exec(html)) !== null) {
        const href = match[1];
        const title = match[2].trim();
        const fullUrl = href.startsWith("http")
          ? href
          : `https://www.crunchboard.com${href}`;
        if (seen.has(fullUrl) || title.length < 3) continue;
        seen.add(fullUrl);

        results.push({
          source: "crunchboard",
          externalId: `cb-${urlToId(fullUrl)}`,
          title,
          company: "Unknown",
          url: fullUrl,
          description: "",
          location: "Unknown",
          techStack: extractTechStack(title),
        });
      }

      // Broader: h2/h3 headings with links
      if (results.length === 0) {
        const headingRegex =
          /<h[234][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h[234]>/gi;
        while ((match = headingRegex.exec(html)) !== null) {
          const href = match[1];
          const title = match[2].trim();
          const fullUrl = href.startsWith("http")
            ? href
            : `https://www.crunchboard.com${href}`;
          if (seen.has(fullUrl) || title.length < 3) continue;
          // Filter for tech roles
          if (
            !/engineer|developer|design|manager|lead|senior|junior|full.?stack|front.?end|back.?end|devops|data|product|architect|sre|platform/i.test(
              title
            )
          )
            continue;
          seen.add(fullUrl);

          results.push({
            source: "crunchboard",
            externalId: `cb-${urlToId(fullUrl)}`,
            title,
            company: "Unknown",
            url: fullUrl,
            description: "",
            location: "Unknown",
            techStack: extractTechStack(title),
          });
        }
      }

      // Try to find company names from surrounding HTML
      for (const job of results) {
        if (job.company !== "Unknown") continue;
        const urlEscaped = job.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const contextMatch = html.match(
          new RegExp(`[\\s\\S]{0,400}${urlEscaped}[\\s\\S]{0,400}`)
        );
        if (contextMatch) {
          const companyMatch = contextMatch[0].match(
            /<(?:span|div|p|td)[^>]*class="[^"]*(?:company|employer|org)[^"]*"[^>]*>([^<]+)/i
          );
          if (companyMatch) {
            job.company = companyMatch[1].trim();
          }
        }
      }

      // Try to extract location from nearby elements
      for (const job of results) {
        if (job.location !== "Unknown") continue;
        const urlEscaped = job.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const contextMatch = html.match(
          new RegExp(`[\\s\\S]{0,400}${urlEscaped}[\\s\\S]{0,400}`)
        );
        if (contextMatch) {
          const locationMatch = contextMatch[0].match(
            /<(?:span|div|p|td)[^>]*class="[^"]*location[^"]*"[^>]*>([^<]+)/i
          );
          if (locationMatch) {
            job.location = locationMatch[1].trim();
          }
        }
      }

      console.log(`  crunchboard: found ${results.length} jobs from HTML`);
      return results;
    } catch {
      console.error("CrunchBoard fetch failed");
      return [];
    }
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
