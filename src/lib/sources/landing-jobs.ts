import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Landing.jobs — European tech jobs
// Scrapes job listings from https://landing.jobs/jobs?remote=true&match=developer
// Focus on European remote tech roles

export const landingJobs: SourceAdapter = {
  name: "landing-jobs",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://landing.jobs/jobs?remote=true&match=developer",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!res.ok) {
        console.error(`Landing.jobs returned ${res.status}`);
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
            const salary = posting.baseSalary?.value
              ? `${posting.baseSalary.currency || "EUR"} ${posting.baseSalary.value.minValue || ""}-${posting.baseSalary.value.maxValue || ""}`
              : undefined;

            results.push({
              source: "landing-jobs",
              externalId: String(id),
              title: posting.title || "",
              company: posting.hiringOrganization?.name || "Unknown",
              companyUrl: posting.hiringOrganization?.sameAs,
              url: posting.url || "https://landing.jobs",
              description: desc.slice(0, 500),
              location:
                posting.jobLocation?.address?.addressLocality ||
                posting.jobLocation?.address?.addressCountry ||
                "Europe (Remote)",
              salary,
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

      // Fallback: parse job cards from HTML
      // Landing.jobs uses /jobs/<slug> style links
      if (results.length === 0) {
        const jobPattern =
          /<a[^>]+href="(\/jobs\/[^"]+)"[^>]*>[\s\S]*?([^<]{5,100})/g;
        let match;
        while ((match = jobPattern.exec(html)) !== null) {
          const [, path, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(path)) continue;
          seen.add(path);

          const context = html.slice(match.index, match.index + 1200);

          const companyMatch = context.match(
            /(?:company|employer|at)\s*[^>]*>([^<]+)/i
          );
          const locationMatch = context.match(
            /(?:location|city|country)\s*[^>]*>([^<]+)/i
          );
          const salaryMatch = context.match(
            /(?:salary|compensation|pay)\s*[^>]*>\s*([^<]*(?:€|EUR|\$|£|GBP)[^<]*)/i
          );

          results.push({
            source: "landing-jobs",
            externalId: path,
            title,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://landing.jobs${path}`,
            description: "",
            location: locationMatch?.[1]?.trim() || "Europe (Remote)",
            salary: salaryMatch?.[1]?.trim(),
            techStack: extractTechStack(title),
          });
        }
      }

      // Second fallback: broader pattern for any job-related links
      if (results.length === 0) {
        const linkPattern =
          /<a[^>]+href="([^"]*(?:\/offer|\/job|\/position)[^"]*)"[^>]*>\s*([^<]{5,100})/gi;
        let match;
        while ((match = linkPattern.exec(html)) !== null) {
          const [, href, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(href)) continue;
          seen.add(href);

          const url = href.startsWith("http")
            ? href
            : `https://landing.jobs${href}`;

          results.push({
            source: "landing-jobs",
            externalId: href,
            title,
            company: "Unknown",
            url,
            description: "",
            location: "Europe (Remote)",
            techStack: extractTechStack(title),
          });
        }
      }

      console.log(`Landing.jobs: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Landing.jobs fetch failed");
      return [];
    }
  },
};
