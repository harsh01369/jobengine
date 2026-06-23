import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// DailyRemote — Remote software development jobs
// Scrapes job listings from dailyremote.com

function urlToId(url: string): string {
  try {
    const path = new URL(url).pathname;
    return path.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "-").slice(0, 100);
  } catch {
    return url.slice(0, 100);
  }
}

export const dailyRemote: SourceAdapter = {
  name: "daily-remote",

  async fetch(): Promise<RawOpportunity[]> {
    const urls = [
      "https://dailyremote.com/remote-software-development-jobs",
      "https://dailyremote.com/remote-engineering-jobs",
    ];

    const allJobs: RawOpportunity[] = [];
    const seen = new Set<string>();

    for (const pageUrl of urls) {
      try {
        const res = await fetch(pageUrl, {
          headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          console.error(`  daily-remote: HTTP ${res.status} for ${pageUrl}`);
          continue;
        }

        const html = await res.text();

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

              allJobs.push({
                source: "daily-remote",
                externalId: `dr-${urlToId(url)}`,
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

        // Fallback: parse job cards from HTML
        // Look for job card patterns — anchor tags linking to job detail pages
        const jobLinkRegex =
          /<a[^>]+href="((?:https?:\/\/dailyremote\.com)?\/remote-job\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
        let match;
        while ((match = jobLinkRegex.exec(html)) !== null) {
          const href = match[1];
          const fullUrl = href.startsWith("http")
            ? href
            : `https://dailyremote.com${href}`;
          if (seen.has(fullUrl)) continue;
          seen.add(fullUrl);

          const cardHtml = match[2];
          const title = extractFirstText(cardHtml);
          if (!title || title.length < 3) continue;

          const companyMatch = cardHtml.match(
            /<(?:span|div|p)[^>]*class="[^"]*company[^"]*"[^>]*>([^<]+)/i
          );
          const locationMatch = cardHtml.match(
            /<(?:span|div|p)[^>]*class="[^"]*location[^"]*"[^>]*>([^<]+)/i
          );

          allJobs.push({
            source: "daily-remote",
            externalId: `dr-${urlToId(fullUrl)}`,
            title,
            company: companyMatch ? companyMatch[1].trim() : "Unknown",
            url: fullUrl,
            description: "",
            location: locationMatch ? locationMatch[1].trim() : "Remote",
            techStack: extractTechStack(cardHtml),
          });
        }

        // Even broader fallback: h2/h3 titles near job links
        if (allJobs.length === 0) {
          const titleRegex = /<h[23][^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?<\/h[23]>/gi;
          while ((match = titleRegex.exec(html)) !== null) {
            const href = match[1];
            const title = match[2].trim();
            const fullUrl = href.startsWith("http")
              ? href
              : `https://dailyremote.com${href}`;
            if (seen.has(fullUrl) || title.length < 3) continue;
            seen.add(fullUrl);

            allJobs.push({
              source: "daily-remote",
              externalId: `dr-${urlToId(fullUrl)}`,
              title,
              company: "Unknown",
              url: fullUrl,
              description: "",
              location: "Remote",
              techStack: extractTechStack(title),
            });
          }
        }
      } catch {
        console.error(`DailyRemote fetch failed for ${pageUrl}`);
      }
    }

    console.log(`  daily-remote: found ${allJobs.length} jobs from HTML`);
    return allJobs;
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function extractFirstText(html: string): string {
  const stripped = stripHtml(html).trim();
  // Return the first meaningful chunk of text
  const lines = stripped.split(/\s{2,}/);
  return lines[0]?.trim() || "";
}
