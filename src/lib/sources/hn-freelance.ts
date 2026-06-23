import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Hacker News "Freelancer? Seeking Freelancer?" — Monthly thread
// Uses the Algolia HN Search API (free, no auth)
// Same pattern as hn-hiring.ts but for the freelance thread

interface HNItem {
  objectID: string;
  comment_text: string;
  created_at: string;
}

export const hnFreelance: SourceAdapter = {
  name: "hn-freelance",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      // Search for the latest "Freelancer? Seeking Freelancer?" thread
      // Sort by date descending and filter to last 45 days to get the current month's thread
      const cutoff = Math.floor(Date.now() / 1000) - 45 * 24 * 60 * 60;
      const searchRes = await fetch(
        `https://hn.algolia.com/api/v1/search?query=%22Freelancer%3F%20Seeking%20freelancer%3F%22&tags=story&hitsPerPage=1&numericFilters=created_at_i>${cutoff}`,
        { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
      );
      if (!searchRes.ok) return [];
      const searchData = await searchRes.json() as { hits: { objectID: string }[] };
      if (!searchData.hits.length) return [];

      const storyId = searchData.hits[0].objectID;

      // Fetch comments (each is a freelance gig)
      const commentsRes = await fetch(
        `https://hn.algolia.com/api/v1/search?tags=comment,story_${storyId}&hitsPerPage=200`,
        { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
      );
      if (!commentsRes.ok) return [];
      const commentsData = await commentsRes.json() as { hits: HNItem[] };

      const jobs: RawOpportunity[] = [];

      for (const comment of commentsData.hits) {
        if (!comment.comment_text) continue;
        const parsed = parseFreelanceComment(comment.comment_text, comment.objectID, comment.created_at);
        if (parsed) jobs.push(parsed);
      }

      return jobs;
    } catch {
      console.error("HN Freelance fetch failed");
      return [];
    }
  },
};

function parseFreelanceComment(html: string, id: string, createdAt: string): RawOpportunity | null {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < 50) return null;

  // SEEKING FREELANCER posts are what we want (companies looking for freelancers)
  // Skip FREELANCER posts (people offering their services)
  const isSeekingFreelancer =
    /seeking freelancer/i.test(text) ||
    /looking for/i.test(text) ||
    /need.*developer/i.test(text) ||
    /hiring.*freelance/i.test(text);

  if (!isSeekingFreelancer) return null;

  // Check for remote keywords
  const isRemote = /remote|anywhere|distributed|global/i.test(text);
  if (!isRemote) return null;

  // Parse "Company | Role | Details" format
  const firstLine = text.split("\n")[0] || text.slice(0, 200);
  const parts = firstLine.split("|").map(p => p.trim());

  let company = "Unknown";
  let title = "Freelance Developer";

  if (parts.length >= 2) {
    company = parts[0] || "Unknown";
    title = parts[1] || "Freelance Developer";
  }

  // Extract URL if present
  const urlMatch = text.match(/https?:\/\/[^\s<>"]+/);
  const url = urlMatch ? urlMatch[0] : `https://news.ycombinator.com/item?id=${id}`;

  // Budget parsing
  const budgetMatch = text.match(/\$[\d,]+(?:\s*[-–]\s*\$?[\d,]+)?(?:\s*\/\s*(?:hr|hour|month|week))?/i);

  return {
    source: "hn-freelance",
    externalId: id,
    title: title.slice(0, 200),
    company: company.slice(0, 200),
    url,
    description: text.slice(0, 5000),
    location: "Remote",
    techStack: extractTechStack(text),
    postedAt: new Date(createdAt),
    type: "FREELANCE",
    budget: budgetMatch ? budgetMatch[0] : undefined,
  };
}
