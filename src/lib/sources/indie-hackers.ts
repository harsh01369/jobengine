import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Indie Hackers: Jobs from bootstrapped/indie companies
// Scrapes job listings from https://www.indiehackers.com/jobs
// Typically remote-first roles at small, profitable companies
//
// KNOWN BROKEN as of 2026-11-29: the jobs page now returns HTTP 410 Gone.
// Confirmed by direct request, not a parsing issue in the code below —
// indiehackers.com appears to have removed or relocated this page.

export const indieHackers: SourceAdapter = {
  name: "indie-hackers",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://www.indiehackers.com/jobs", {
        headers: {
          "User-Agent": "jobengine/0.1 (job-search-tool)",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        console.error(`Indie Hackers returned ${res.status}`);
        return [];
      }

      const html = await res.text();
      const results: RawOpportunity[] = [];
      const seen = new Set<string>();

      // Try JSON-LD
      const jsonLdMatches = html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
      );
      for (const m of jsonLdMatches) {
        try {
          const data = JSON.parse(m[1]);
          const postings = Array.isArray(data) ? data : [data];
          for (const posting of postings) {
            if (posting["@type"] !== "JobPosting") continue;
            const id =
              posting.identifier?.value || posting.url || posting.title;
            if (!id || seen.has(String(id))) continue;
            seen.add(String(id));

            const desc = (posting.description || "").replace(/<[^>]+>/g, " ");
            results.push({
              source: "indie-hackers",
              externalId: String(id),
              title: posting.title || "",
              company: posting.hiringOrganization?.name || "Unknown",
              url: posting.url || "https://www.indiehackers.com/jobs",
              description: desc.slice(0, 500),
              location: "Remote",
              techStack: extractTechStack(desc + " " + (posting.title || "")),
              postedAt: posting.datePosted
                ? new Date(posting.datePosted)
                : undefined,
            });
          }
        } catch {
          // Invalid JSON-LD
        }
      }

      // Try embedded JSON data (React/Next.js apps often embed state)
      // Only walk structured data, avoid JSON.stringify + regex on large state trees
      if (results.length === 0) {
        const statePatterns = [
          /window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?})\s*;?\s*<\/script>/,
          /window\.__NEXT_DATA__\s*=\s*({[\s\S]*?})\s*;?\s*<\/script>/,
          /__PRELOADED_STATE__\s*=\s*({[\s\S]*?})\s*;?\s*<\/script>/,
        ];
        for (const pattern of statePatterns) {
          const stateMatch = html.match(pattern);
          if (!stateMatch) continue;
          try {
            const state = JSON.parse(stateMatch[1]);
            // Walk the state tree looking for arrays of job-like objects
            const queue: unknown[] = [state];
            while (queue.length > 0 && results.length < 100) {
              const node = queue.shift();
              if (Array.isArray(node)) {
                for (const item of node) {
                  if (item && typeof item === "object" && "title" in item && "url" in item) {
                    const obj = item as Record<string, unknown>;
                    const title = String(obj.title || "");
                    const url = String(obj.url || "");
                    const company = String(obj.company || "Unknown");
                    if (!title || !url || seen.has(url)) continue;
                    seen.add(url);
                    results.push({
                      source: "indie-hackers",
                      externalId: url,
                      title,
                      company,
                      url: url.startsWith("http")
                        ? url
                        : `https://www.indiehackers.com${url}`,
                      description: "",
                      location: "Remote",
                      techStack: extractTechStack(title),
                    });
                  }
                  if (item && typeof item === "object") queue.push(item);
                }
              } else if (node && typeof node === "object") {
                for (const val of Object.values(node as Record<string, unknown>)) {
                  if (val && typeof val === "object") queue.push(val);
                }
              }
            }
          } catch {
            // Invalid state JSON
          }
        }
      }

      // Fallback: parse job listing links from HTML
      if (results.length === 0) {
        const jobPattern =
          /<a[^>]+href="(\/jobs\/[^"]+)"[^>]*>[\s\S]*?([^<]{5,100})/g;
        let match;
        while ((match = jobPattern.exec(html)) !== null) {
          const [, path, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(path)) continue;
          seen.add(path);

          const context = html.slice(match.index, match.index + 800);
          const companyMatch = context.match(
            /(?:company|posted\s+by|at)\s*[^>]*>([^<]+)/i
          );

          results.push({
            source: "indie-hackers",
            externalId: path,
            title,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://www.indiehackers.com${path}`,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      // Third fallback: any link containing "job" in the path
      if (results.length === 0) {
        const linkPattern =
          /<a[^>]+href="([^"]*job[^"]*)"[^>]*>\s*([^<]{5,100})/gi;
        let match;
        while ((match = linkPattern.exec(html)) !== null) {
          const [, href, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(href)) continue;
          seen.add(href);

          const url = href.startsWith("http")
            ? href
            : `https://www.indiehackers.com${href}`;

          results.push({
            source: "indie-hackers",
            externalId: href,
            title,
            company: "Unknown",
            url,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      console.log(`Indie Hackers: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Indie Hackers fetch failed");
      return [];
    }
  },
};
