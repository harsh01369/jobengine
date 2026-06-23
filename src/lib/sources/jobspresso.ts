import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Jobspresso — Curated remote engineering jobs
// Scrapes job listings from jobspresso.co

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.slice(0, 100);
  }
}

export const jobspresso: SourceAdapter = {
  name: "jobspresso",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://jobspresso.co/remotework/engineering/",
        {
          headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!res.ok) {
        console.error(`  jobspresso: HTTP ${res.status}`);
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
              source: "jobspresso",
              externalId: `jp-${urlToId(url)}`,
              title: job.title || "",
              company: job.hiringOrganization?.name || "Unknown",
              url,
              description: stripHtml(job.description || ""),
              location:
                job.jobLocation?.address?.addressLocality || "Remote",
              techStack: extractTechStack(job.description || ""),
              postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
            });
          }
        } catch {
          // JSON-LD parse failed
        }
      }

      // Fallback: parse job listing links
      // Jobspresso uses WordPress-style listings with post links
      const jobLinkRegex =
        /<a[^>]+href="(https?:\/\/jobspresso\.co\/job\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
      let match;
      while ((match = jobLinkRegex.exec(html)) !== null) {
        const jobUrl = match[1];
        const title = match[2].trim();
        if (seen.has(jobUrl) || title.length < 3) continue;
        seen.add(jobUrl);

        results.push({
          source: "jobspresso",
          externalId: `jp-${urlToId(jobUrl)}`,
          title,
          company: "Unknown",
          url: jobUrl,
          description: "",
          location: "Remote",
          techStack: extractTechStack(title),
        });
      }

      // Try broader patterns: h2/h3 with links
      if (results.length === 0) {
        const headingRegex =
          /<h[23][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h[23]>/gi;
        while ((match = headingRegex.exec(html)) !== null) {
          const href = match[1];
          const title = match[2].trim();
          const fullUrl = href.startsWith("http")
            ? href
            : `https://jobspresso.co${href}`;
          if (seen.has(fullUrl) || title.length < 3) continue;
          seen.add(fullUrl);

          results.push({
            source: "jobspresso",
            externalId: `jp-${urlToId(fullUrl)}`,
            title,
            company: "Unknown",
            url: fullUrl,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      // Parse company names from nearby elements
      for (const job of results) {
        if (job.company !== "Unknown") continue;
        // Try to find company near the job URL in HTML
        const urlEscaped = job.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const contextMatch = html.match(
          new RegExp(urlEscaped + "[\\s\\S]{0,500}")
        );
        if (contextMatch) {
          const companyMatch = contextMatch[0].match(
            /<(?:span|div|p|li)[^>]*class="[^"]*company[^"]*"[^>]*>([^<]+)/i
          );
          if (companyMatch) {
            job.company = companyMatch[1].trim();
          }
        }
      }

      console.log(`  jobspresso: found ${results.length} jobs from HTML`);
      return results;
    } catch {
      console.error("Jobspresso fetch failed");
      return [];
    }
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
