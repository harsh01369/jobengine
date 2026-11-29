import { createHash } from "crypto";
import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// AI Jobs: AI/ML specific job listings
// Scrapes job listings from aijobs.net
//
// AMBIGUOUS as of 2026-11-29, not confirmed fixable or confirmed dead. The
// homepage now serves a completely different "foorilla" platform (its own
// branding, nav sections /work/ /build/ /meet/ /research/ /code/ /media/
// /hiring/) with no JobPosting JSON-LD and no /job/ links anywhere on it.
// /work/ and /api/list/ both 301-redirect elsewhere, and the nav includes
// /dashboard/ and /account/, suggesting listings may now sit behind a
// login. Didn't find a working public listing endpoint in a real attempt;
// not guessing at one. Worth a fresh look, not assumed permanently dead.

function urlToStableId(url: string): string {
  try {
    // Normalize: strip query params, trailing slashes, and lowercase
    const u = new URL(url);
    const normalized = (u.origin + u.pathname).replace(/\/+$/, "").toLowerCase();
    return createHash("md5").update(normalized).digest("hex").slice(0, 16);
  } catch {
    return createHash("md5").update(url).digest("hex").slice(0, 16);
  }
}

export const aiJobs: SourceAdapter = {
  name: "ai-jobs",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://aijobs.net/", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.error(`  ai-jobs: HTTP ${res.status}`);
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
              : data["@type"] === "ItemList" && data.itemListElement
                ? data.itemListElement
                    .map((e: { item?: unknown }) => e.item || e)
                    .filter((d: { "@type"?: string }) => d["@type"] === "JobPosting")
                : [];

          for (const job of postings) {
            const url = job.url || "";
            if (!url || seen.has(url)) continue;
            seen.add(url);

            results.push({
              source: "ai-jobs",
              externalId: `ai-${urlToStableId(url)}`,
              title: job.title || "",
              company: job.hiringOrganization?.name || "Unknown",
              url,
              description: stripHtml(job.description || ""),
              location:
                job.jobLocation?.address?.addressLocality ||
                job.jobLocationType ||
                "Remote",
              techStack: extractTechStack(job.description || ""),
              postedAt: job.datePosted ? new Date(job.datePosted) : undefined,
            });
          }
        } catch {
          // JSON-LD parse failed
        }
      }

      // Fallback: parse job listing links from HTML
      // aijobs.net typically has job links in a list/card format
      const jobLinkRegex =
        /<a[^>]+href="(https?:\/\/(?:www\.)?aijobs\.net\/job\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
      let match;
      while ((match = jobLinkRegex.exec(html)) !== null) {
        const jobUrl = match[1];
        const title = match[2].trim();
        if (seen.has(jobUrl) || title.length < 3) continue;
        seen.add(jobUrl);

        results.push({
          source: "ai-jobs",
          externalId: `ai-${urlToStableId(jobUrl)}`,
          title,
          company: "Unknown",
          url: jobUrl,
          description: "",
          location: "Remote",
          techStack: extractTechStack(title),
        });
      }

      // Broader: any internal links that look like job pages
      if (results.length === 0) {
        const internalLinkRegex =
          /<a[^>]+href="((?:https?:\/\/(?:www\.)?aijobs\.net)?\/[^"]*(?:job|position|role)[^"]*)"[^>]*>([^<]+)<\/a>/gi;
        while ((match = internalLinkRegex.exec(html)) !== null) {
          const href = match[1];
          const title = match[2].trim();
          const fullUrl = href.startsWith("http")
            ? href
            : `https://aijobs.net${href}`;
          if (seen.has(fullUrl) || title.length < 3) continue;
          seen.add(fullUrl);

          results.push({
            source: "ai-jobs",
            externalId: `ai-${urlToStableId(fullUrl)}`,
            title,
            company: "Unknown",
            url: fullUrl,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      // Heading-based fallback
      if (results.length === 0) {
        const headingRegex =
          /<h[234][^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h[234]>/gi;
        while ((match = headingRegex.exec(html)) !== null) {
          const href = match[1];
          const title = match[2].trim();
          const fullUrl = href.startsWith("http")
            ? href
            : `https://aijobs.net${href}`;
          if (seen.has(fullUrl) || title.length < 3) continue;
          seen.add(fullUrl);

          results.push({
            source: "ai-jobs",
            externalId: `ai-${urlToStableId(fullUrl)}`,
            title,
            company: "Unknown",
            url: fullUrl,
            description: "",
            location: "Remote",
            techStack: extractTechStack(title),
          });
        }
      }

      // Try to enrich company names from surrounding context
      for (const job of results) {
        if (job.company !== "Unknown") continue;
        const urlEscaped = job.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const contextMatch = html.match(
          new RegExp(`[\\s\\S]{0,300}${urlEscaped}[\\s\\S]{0,300}`)
        );
        if (contextMatch) {
          const companyMatch = contextMatch[0].match(
            /<(?:span|div|p|td)[^>]*class="[^"]*company[^"]*"[^>]*>([^<]+)/i
          );
          if (companyMatch) {
            job.company = companyMatch[1].trim();
          }
        }
      }

      console.log(`  ai-jobs: found ${results.length} jobs from HTML`);
      return results;
    } catch {
      console.error("AIJobs fetch failed");
      return [];
    }
  },
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
