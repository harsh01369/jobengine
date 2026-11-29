import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Y Combinator / Work at a Startup — HN Firebase API
// Fetches top job stories from Hacker News (official YC job posts)

interface HNJobItem {
  id: number;
  title?: string;
  text?: string;
  url?: string;
  time?: number;
  by?: string;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCompanyFromTitle(title: string): { company: string; cleanTitle: string } {
  // YC job titles are often: "Company Name (YC W24) Is Hiring..."
  const ycMatch = title.match(/^(.+?)\s*\(.*?\)\s*(is|are)\s+hiring/i);
  if (ycMatch) {
    return { company: ycMatch[1].trim(), cleanTitle: title };
  }

  // Try: "Company Name Is Hiring..." without YC batch
  const hiringMatch = title.match(/^(.+?)\s+(is|are)\s+hiring/i);
  if (hiringMatch) {
    return { company: hiringMatch[1].trim(), cleanTitle: title };
  }

  // Fallback: use whole title as both
  return { company: title, cleanTitle: title };
}

export const ycJobs: SourceAdapter = {
  name: "yc-jobs",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const storiesRes = await fetch(
        "https://hacker-news.firebaseio.com/v0/jobstories.json",
        {
          headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!storiesRes.ok) return [];
      const storyIds = (await storiesRes.json()) as number[];

      // Limit to 30 items
      const ids = storyIds.slice(0, 30);
      const jobs: RawOpportunity[] = [];

      for (const id of ids) {
        try {
          const itemRes = await fetch(
            `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            {
              headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
              signal: AbortSignal.timeout(15000),
            }
          );
          if (!itemRes.ok) continue;
          const item = (await itemRes.json()) as HNJobItem;

          if (!item || !item.title) continue;

          const { company, cleanTitle } = parseCompanyFromTitle(stripHtml(item.title));
          const description = item.text ? stripHtml(item.text) : "";
          const url =
            item.url || `https://news.ycombinator.com/item?id=${item.id}`;

          jobs.push({
            source: "yc-jobs",
            externalId: String(item.id),
            title: cleanTitle,
            company,
            url,
            description,
            location: "Remote",
            salary: undefined,
            techStack: extractTechStack(
              `${item.title} ${description}`
            ),
            postedAt: item.time ? new Date(item.time > 10000000000 ? item.time : item.time * 1000) : undefined,
          });

          await delay(200);
        } catch {
          // Skip individual item errors
          continue;
        }
      }

      return jobs;
    } catch {
      console.error("YC Jobs fetch failed");
      return [];
    }
  },
};
