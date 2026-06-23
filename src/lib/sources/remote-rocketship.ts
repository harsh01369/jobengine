import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Remote Rocketship — Remote software developer jobs
// Scrapes job listings from https://www.remoterocketship.com/jobs/software-developer
// Aggregates remote tech roles with salary data

export const remoteRocketship: SourceAdapter = {
  name: "remote-rocketship",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://www.remoterocketship.com/jobs/software-developer",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!res.ok) {
        console.error(`Remote Rocketship returned ${res.status}`);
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
              ? `${posting.baseSalary.currency || "$"}${posting.baseSalary.value.minValue || ""}-${posting.baseSalary.value.maxValue || ""}`
              : undefined;

            results.push({
              source: "remote-rocketship",
              externalId: String(id),
              title: posting.title || "",
              company: posting.hiringOrganization?.name || "Unknown",
              companyUrl: posting.hiringOrganization?.sameAs,
              url: posting.url || "https://www.remoterocketship.com",
              description: desc.slice(0, 500),
              location:
                posting.jobLocation?.address?.addressLocality ||
                posting.jobLocationType ||
                "Remote",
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

      // Fallback: parse job cards
      // Remote Rocketship uses /jobs/<slug> style links
      if (results.length === 0) {
        const jobPattern =
          /<a[^>]+href="(\/jobs?\/[^"]+)"[^>]*>[\s\S]*?([^<]{5,100})/g;
        let match;
        while ((match = jobPattern.exec(html)) !== null) {
          const [, path, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(path)) continue;
          // Skip category/filter links
          if (path === "/jobs/software-developer" || path === "/jobs") continue;
          seen.add(path);

          const context = html.slice(match.index, match.index + 1200);

          const companyMatch = context.match(
            /(?:company|employer|at|by)\s*[^>]*>([^<]+)/i
          );
          const locationMatch = context.match(
            /(?:location|region|country)\s*[^>]*>([^<]+)/i
          );
          const salaryMatch = context.match(
            /(?:salary|pay|compensation)\s*[^>]*>\s*([^<]*\$[^<]*)/i
          );

          results.push({
            source: "remote-rocketship",
            externalId: path,
            title,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://www.remoterocketship.com${path}`,
            description: "",
            location: locationMatch?.[1]?.trim() || "Remote",
            salary: salaryMatch?.[1]?.trim(),
            techStack: extractTechStack(title),
          });
        }
      }

      // Second fallback: look for structured card data
      if (results.length === 0) {
        // Try to find Next.js __NEXT_DATA__ or similar embedded JSON
        const nextDataMatch = html.match(
          /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
        );
        if (nextDataMatch) {
          try {
            const nextData = JSON.parse(nextDataMatch[1]);
            const jsonStr = JSON.stringify(nextData);
            // Extract job-like objects from stringified data
            const titleMatches = jsonStr.matchAll(
              /"title"\s*:\s*"([^"]+)"[\s\S]*?"(?:company|companyName)"\s*:\s*"([^"]+)"[\s\S]*?"(?:url|slug|link)"\s*:\s*"([^"]+)"/g
            );
            for (const entry of titleMatches) {
              const [, title, company, urlOrSlug] = entry;
              if (seen.has(urlOrSlug)) continue;
              seen.add(urlOrSlug);

              const url = urlOrSlug.startsWith("http")
                ? urlOrSlug
                : `https://www.remoterocketship.com/jobs/${urlOrSlug}`;

              results.push({
                source: "remote-rocketship",
                externalId: urlOrSlug,
                title,
                company,
                url,
                description: "",
                location: "Remote",
                techStack: extractTechStack(title),
              });
            }
          } catch {
            // Invalid JSON
          }
        }
      }

      console.log(`Remote Rocketship: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Remote Rocketship fetch failed");
      return [];
    }
  },
};
