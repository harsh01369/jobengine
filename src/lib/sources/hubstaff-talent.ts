import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Hubstaff Talent — Full-time remote developer jobs
// Scrapes job listings from https://talent.hubstaff.com/search/jobs
// type=2 means full-time remote positions

export const hubstaffTalent: SourceAdapter = {
  name: "hubstaff-talent",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://talent.hubstaff.com/search/jobs?search%5Bkeywords%5D=developer&search%5Btype%5D=2",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (job-search-tool)",
            Accept: "text/html",
          },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!res.ok) {
        console.error(`Hubstaff Talent returned ${res.status}`);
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
              source: "hubstaff-talent",
              externalId: String(id),
              title: posting.title || "",
              company: posting.hiringOrganization?.name || "Unknown",
              url: posting.url || "https://talent.hubstaff.com",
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

      // Fallback: parse job cards
      // Hubstaff Talent uses /search/jobs/<id> style links
      if (results.length === 0) {
        const jobPattern =
          /<a[^>]+href="(\/search\/jobs\/\d+[^"]*)"[^>]*>[\s\S]*?([^<]{5,100})/g;
        let match;
        while ((match = jobPattern.exec(html)) !== null) {
          const [, path, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(path)) continue;
          seen.add(path);

          const context = html.slice(match.index, match.index + 1000);
          const companyMatch = context.match(
            /(?:company|employer|by)\s*[^>]*>([^<]+)/i
          );
          const budgetMatch = context.match(
            /(?:salary|budget|pay|rate)\s*[^>]*>\s*([^<]*\$[^<]+)/i
          );

          results.push({
            source: "hubstaff-talent",
            externalId: path,
            title,
            company: companyMatch?.[1]?.trim() || "Unknown",
            url: `https://talent.hubstaff.com${path}`,
            description: "",
            location: "Remote",
            salary: budgetMatch?.[1]?.trim(),
            techStack: extractTechStack(title),
          });
        }
      }

      // Second fallback: broader job link pattern
      if (results.length === 0) {
        const linkPattern =
          /<a[^>]+href="([^"]*\/jobs?\/[^"]*)"[^>]*>\s*([^<]{5,100})/g;
        let match;
        while ((match = linkPattern.exec(html)) !== null) {
          const [, href, rawTitle] = match;
          const title = rawTitle.trim();
          if (!title || seen.has(href)) continue;
          // Skip navigation links
          if (title.length < 10) continue;
          seen.add(href);

          const url = href.startsWith("http")
            ? href
            : `https://talent.hubstaff.com${href}`;

          results.push({
            source: "hubstaff-talent",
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

      console.log(`Hubstaff Talent: found ${results.length} jobs`);
      return results;
    } catch {
      console.error("Hubstaff Talent fetch failed");
      return [];
    }
  },
};
