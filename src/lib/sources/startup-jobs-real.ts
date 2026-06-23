import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Startup.jobs — Remote developer jobs from startups
// Scrapes job listings from https://startup.jobs/remote-jobs?q=developer

export const startupJobsReal: SourceAdapter = {
  name: "startup-jobs-real",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://startup.jobs/remote-jobs?q=developer",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!res.ok) {
        console.error(`Startup.jobs returned ${res.status}`);
        return [];
      }

      const html = await res.text();
      const results: RawOpportunity[] = [];
      const seen = new Set<string>();

      // Try JSON-LD structured data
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
              source: "startup-jobs-real",
              externalId: String(id),
              title: posting.title || "",
              company: posting.hiringOrganization?.name || "Unknown",
              companyUrl: posting.hiringOrganization?.sameAs,
              url: posting.url || "https://startup.jobs",
              description: desc.slice(0, 500),
              location:
                posting.jobLocation?.address?.addressLocality || "Remote",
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

      // Fallback: parse job listing links
      if (results.length === 0) {
        // Startup.jobs typically has links like /jobs/<id> or /remote-jobs/<slug>
        const jobPattern =
          /<a[^>]+href="(\/jobs?\/[^"]+)"[^>]*>[\s\S]*?<[^>]*>\s*([^<]{5,100})/g;
        let match;
        while ((match = jobPattern.exec(html)) !== null) {
          const [, path, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(path)) continue;
          seen.add(path);

          // Look for company info nearby
          const context = html.slice(match.index, match.index + 800);
          const companyMatch = context.match(
            /company[^>]*>([^<]+)/i
          );

          results.push({
            source: "startup-jobs-real",
            externalId: path,
            title,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://startup.jobs${path}`,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      // Second fallback: broader anchor pattern
      if (results.length === 0) {
        const linkPattern =
          /<a[^>]+href="(https?:\/\/startup\.jobs\/[^"]*job[^"]*)"[^>]*>\s*([^<]{5,100})/gi;
        let match;
        while ((match = linkPattern.exec(html)) !== null) {
          const [, url, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(url)) continue;
          seen.add(url);

          results.push({
            source: "startup-jobs-real",
            externalId: url,
            title,
            company: "Unknown",
            url,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      console.log(`Startup.jobs: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Startup.jobs fetch failed");
      return [];
    }
  },
};
