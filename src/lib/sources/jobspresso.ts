import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Jobspresso: Curated remote engineering jobs
// Scrapes job listings from jobspresso.co
//
// FIXED 2026-11-29: the old category URL (jobspresso.co/remotework/engineering/)
// now 301-redirects to a single job's detail page rather than a listing —
// confirmed live (res.redirected === true, res.url ends in /job/<slug>/).
// Jobspresso's main listing widget (`<ul class="job_listings">`) also now
// requires JavaScript to populate client-side, so neither the old URL nor
// JSON-LD scraping of the listing page works anymore. They do ship a
// crawler-friendly static fallback list alongside it though
// (`<div id="jp-crawl-jobs-1">`, a plain `<li><a>Title</a> at Company
// (Location) <time datetime="...">` list) — parsing that directly is now
// the primary strategy below, with the old JSON-LD path kept as a fallback
// in case a single-job redirect happens to be the response again.

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#8211;/g, "–")
    .replace(/&#8217;/g, "’")
    .replace(/&#038;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
}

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
        "https://jobspresso.co/remote-software-jobs/",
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

      // Primary: the crawler-friendly static list Jobspresso ships
      // alongside their JS-rendered listing widget.
      const crawlListMatch = html.match(
        /<div id="jp-crawl-jobs-1"[^>]*>[\s\S]*?<ul>([\s\S]*?)<\/ul>/,
      );
      if (crawlListMatch) {
        const itemRegex =
          /<li>\s*<a href="([^"]+)">([^<]+)<\/a>\s*at\s*([^(<]+?)\s*\(([^)]+)\)\s*<time datetime="([^"]+)"/g;
        let m;
        while ((m = itemRegex.exec(crawlListMatch[1])) !== null) {
          const [, url, rawTitle, rawCompany, location, dateStr] = m;
          if (seen.has(url)) continue;
          seen.add(url);

          const title = decodeEntities(rawTitle.trim());
          results.push({
            source: "jobspresso",
            externalId: `jp-${urlToId(url)}`,
            title,
            company: decodeEntities(rawCompany.trim()),
            url,
            description: "",
            location: decodeEntities(location.trim()) || "Remote",
            techStack: extractTechStack(title),
            postedAt: dateStr ? new Date(dateStr) : undefined,
          });
        }
      }

      if (results.length > 0) {
        console.log(`  jobspresso: found ${results.length} jobs from the crawler list`);
        return results;
      }

      // Fallback: try JSON-LD structured data (covers the case where the
      // response is a single job's detail page rather than a listing)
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
