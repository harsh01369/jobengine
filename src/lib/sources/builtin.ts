import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Built In — Remote tech jobs
// Scrapes job listings from https://builtin.com/jobs/remote

export const builtIn: SourceAdapter = {
  name: "builtin",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://builtin.com/jobs/remote", {
        headers: {
          "User-Agent": "jobengine/0.1 (job-search-tool)",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        console.error(`Built In returned ${res.status}`);
        return [];
      }

      const html = await res.text();
      const results: RawOpportunity[] = [];
      const seen = new Set<string>();

      // Try JSON-LD first
      const jsonLdMatches = html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
      );
      for (const m of jsonLdMatches) {
        try {
          const data = JSON.parse(m[1]);
          if (data["@type"] === "JobPosting") {
            const id = data.identifier?.value || data.url || data.title;
            if (!id || seen.has(String(id))) continue;
            seen.add(String(id));

            const desc = data.description || "";
            results.push({
              source: "builtin",
              externalId: String(id),
              title: data.title || "",
              company:
                data.hiringOrganization?.name || "Unknown",
              companyUrl: data.hiringOrganization?.sameAs,
              url: data.url || `https://builtin.com/jobs/remote`,
              description: desc.replace(/<[^>]+>/g, " ").slice(0, 500),
              location:
                data.jobLocation?.address?.addressLocality ||
                data.jobLocationType ||
                "Remote",
              salary: data.baseSalary?.value
                ? `${data.baseSalary.currency || "$"}${data.baseSalary.value.minValue || ""}-${data.baseSalary.value.maxValue || ""}`
                : undefined,
              techStack: extractTechStack(desc + " " + (data.title || "")),
              postedAt: data.datePosted ? new Date(data.datePosted) : undefined,
            });
          }
        } catch {
          // Invalid JSON-LD, skip
        }
      }

      // Fallback: parse job cards from HTML
      // Built In uses data-id attributes and structured card layouts
      if (results.length === 0) {
        const cardPattern =
          /<a[^>]+href="(\/job\/[^"]+)"[^>]*>[\s\S]*?<h2[^>]*>\s*([^<]+)/g;
        let match;
        while ((match = cardPattern.exec(html)) !== null) {
          const [, path, title] = match;
          const cleanTitle = title.trim();
          if (!cleanTitle || seen.has(path)) continue;
          seen.add(path);

          // Try to find company name near the job card
          const afterMatch = html.slice(match.index, match.index + 1000);
          const companyMatch = afterMatch.match(
            /company[^>]*>([^<]+)/i
          );
          const locationMatch = afterMatch.match(
            /location[^>]*>([^<]+)/i
          );

          results.push({
            source: "builtin",
            externalId: path,
            title: cleanTitle,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://builtin.com${path}`,
            description: "",
            location: locationMatch?.[1]?.trim() || "Remote",
            techStack: extractTechStack(cleanTitle),
          });
        }
      }

      // Third fallback: generic link pattern
      if (results.length === 0) {
        const linkPattern =
          /<a[^>]+href="(\/jobs?\/[^"]*)"[^>]*>\s*([^<]{5,80})/g;
        let match;
        while ((match = linkPattern.exec(html)) !== null) {
          const [, path, title] = match;
          const cleanTitle = title.trim();
          if (!cleanTitle || seen.has(path)) continue;
          seen.add(path);

          results.push({
            source: "builtin",
            externalId: path,
            title: cleanTitle,
            company: "Unknown",
            url: `https://builtin.com${path}`,
            description: "",
            location: "Remote",
            techStack: extractTechStack(cleanTitle),
          });
        }
      }

      console.log(`Built In: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Built In fetch failed");
      return [];
    }
  },
};
