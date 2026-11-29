import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// EuropeRemotely: Remote jobs for European timezones
// Scrapes job listings from europeremotely.com
//
// KNOWN BROKEN as of 2026-11-29: returns HTTP 403 with the body "The
// content of the page cannot be displayed" (a WAF block page, tag
// "DMNDT_3" in an HTML comment), confirmed by direct request with the
// same User-Agent this adapter sends. Not a parsing issue.

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.slice(0, 100);
  }
}

export const europeRemotely: SourceAdapter = {
  name: "europe-remotely",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://europeremotely.com/", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.error(`  europe-remotely: HTTP ${res.status}`);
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
              source: "europe-remotely",
              externalId: `er-${urlToId(url)}`,
              title: job.title || "",
              company: job.hiringOrganization?.name || "Unknown",
              url,
              description: stripHtml(job.description || ""),
              location: "Remote (Europe)",
              techStack: extractTechStack(job.description || ""),
              postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
            });
          }
        } catch {
          // JSON-LD parse failed
        }
      }

      // Fallback: parse job listing cards
      // Look for links to job detail pages
      const jobLinkRegex =
        /<a[^>]+href="(https?:\/\/(?:www\.)?europeremotely\.com\/[^"]*job[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
      let match;
      while ((match = jobLinkRegex.exec(html)) !== null) {
        const jobUrl = match[1];
        const cardHtml = match[2];
        const title = extractFirstText(cardHtml);
        if (seen.has(jobUrl) || !title || title.length < 3) continue;
        seen.add(jobUrl);

        results.push({
          source: "europe-remotely",
          externalId: `er-${urlToId(jobUrl)}`,
          title,
          company: extractCompanyFromCard(cardHtml),
          url: jobUrl,
          description: "",
          location: "Remote (Europe)",
          techStack: extractTechStack(cardHtml),
        });
      }

      // Broader fallback: h2/h3 headings with links
      if (results.length === 0) {
        const headingRegex =
          /<h[234][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h[234]>/gi;
        while ((match = headingRegex.exec(html)) !== null) {
          const href = match[1];
          const title = match[2].trim();
          const fullUrl = href.startsWith("http")
            ? href
            : `https://europeremotely.com${href}`;
          if (seen.has(fullUrl) || title.length < 3) continue;
          seen.add(fullUrl);

          results.push({
            source: "europe-remotely",
            externalId: `er-${urlToId(fullUrl)}`,
            title,
            company: "Unknown",
            url: fullUrl,
            description: "",
            location: "Remote (Europe)",
            techStack: extractTechStack(title),
          });
        }
      }

      // Even broader: any external job links
      if (results.length === 0) {
        const anyLinkRegex =
          /<a[^>]+href="(https?:\/\/(?!europeremotely\.com)[^"]+)"[^>]*>([^<]{5,})<\/a>/gi;
        while ((match = anyLinkRegex.exec(html)) !== null) {
          const href = match[1];
          const text = match[2].trim();
          // Filter for job-like titles (contains common job words)
          if (
            !/engineer|developer|design|manager|lead|senior|junior|full.?stack|front.?end|back.?end|devops|data|product/i.test(
              text
            )
          )
            continue;
          if (seen.has(href)) continue;
          seen.add(href);

          results.push({
            source: "europe-remotely",
            externalId: `er-${urlToId(href)}`,
            title: text,
            company: "Unknown",
            url: href,
            description: "",
            location: "Remote (Europe)",
            techStack: extractTechStack(text),
          });
        }
      }

      console.log(`  europe-remotely: found ${results.length} jobs from HTML`);
      return results;
    } catch {
      console.error("EuropeRemotely fetch failed");
      return [];
    }
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function extractFirstText(html: string): string {
  const stripped = stripHtml(html).trim();
  const lines = stripped.split(/\s{2,}/);
  return lines[0]?.trim() || "";
}

function extractCompanyFromCard(html: string): string {
  const companyMatch = html.match(
    /<(?:span|div|p)[^>]*class="[^"]*company[^"]*"[^>]*>([^<]+)/i
  );
  return companyMatch ? companyMatch[1].trim() : "Unknown";
}
