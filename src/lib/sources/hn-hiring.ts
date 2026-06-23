import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Hacker News "Who's Hiring" — Monthly thread, high quality jobs
// Uses the Algolia HN Search API (free, no auth)
// Searches for the CURRENT MONTH's thread specifically to avoid stale results.

interface HNItem {
  objectID: string;
  comment_text: string;
  created_at: string;
  story_title: string;
  author: string;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const hnHiring: SourceAdapter = {
  name: "hn-hiring",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      // Search for THIS MONTH's thread specifically (avoids stale 2020 threads)
      const now = new Date();
      const month = MONTH_NAMES[now.getMonth()];
      const year = now.getFullYear();
      const query = `"Ask HN: Who is hiring? (${month} ${year})"`;

      const searchRes = await fetch(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=1`,
        { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
      );
      if (!searchRes.ok) return [];
      const searchData = await searchRes.json() as { hits: { objectID: string; title: string }[] };

      if (!searchData.hits.length) {
        // Fallback: try last month if current month's thread isn't up yet
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const fallbackQuery = `"Ask HN: Who is hiring? (${MONTH_NAMES[lastMonth.getMonth()]} ${lastMonth.getFullYear()})"`;
        const fallbackRes = await fetch(
          `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(fallbackQuery)}&tags=story&hitsPerPage=1`,
          { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
        );
        if (!fallbackRes.ok) return [];
        const fallbackData = await fallbackRes.json() as { hits: { objectID: string; title: string }[] };
        if (!fallbackData.hits.length) return [];
        searchData.hits = fallbackData.hits;
      }

      const storyId = searchData.hits[0].objectID;
      console.log(`  hn-hiring: found thread ${searchData.hits[0].title} (ID: ${storyId})`);

      // Fetch comments from that thread
      const commentsRes = await fetch(
        `https://hn.algolia.com/api/v1/search?tags=comment,story_${storyId}&hitsPerPage=200`,
        { headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" } }
      );
      if (!commentsRes.ok) return [];
      const commentsData = await commentsRes.json() as { hits: HNItem[] };

      const jobs: RawOpportunity[] = [];

      for (const comment of commentsData.hits) {
        if (!comment.comment_text) continue;
        const parsed = parseHNComment(comment.comment_text, comment.objectID, comment.created_at);
        if (parsed) {
          jobs.push(parsed);
        }
      }

      return jobs;
    } catch {
      console.error("HN Hiring fetch failed");
      return [];
    }
  },
};

function parseHNComment(html: string, id: string, createdAt: string): RawOpportunity | null {
  // Decode HTML entities and strip tags
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/g, "/")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < 50) return null;

  // HN hiring comments start with "Company | Role | Location | ..."
  const firstLine = text.split("\n")[0] || text.slice(0, 300);
  const parts = firstLine.split("|").map(p => p.trim());

  let company = "Unknown";
  let title = "Software Engineer";
  let location = "";

  if (parts.length >= 2) {
    // First part is company name — clean it
    const rawCompany = parts[0].trim();
    // Reject if it looks like a description, not a company name (too long or starts with common words)
    if (rawCompany.length > 0 && rawCompany.length < 80) {
      company = rawCompany;
    }

    // Second part is typically the role/title
    const rawTitle = parts[1].trim();
    if (rawTitle.length > 0 && rawTitle.length < 150) {
      title = rawTitle;
    }

    // Remaining parts: location, salary, remote status
    // Only take short pipe-separated parts (real metadata), skip long descriptions
    const metaParts = parts.slice(2).filter(p => p.length < 100);
    location = metaParts.join(" | ").slice(0, 200);
  } else {
    // No pipe format — try to extract company from the beginning of text
    // Some posts start with "CompanyName (https://...)" or "CompanyName - Role"
    const dashMatch = text.match(/^([A-Z][A-Za-z0-9\s&.]+?)\s*[-–—]\s*(.{5,80})/);
    if (dashMatch) {
      company = dashMatch[1].trim();
      title = dashMatch[2].trim();
    }
  }

  // Skip if company is still unknown AND title is generic
  if (company === "Unknown" && title === "Software Engineer") return null;

  // Check for remote keywords
  const isRemote = /remote|anywhere|distributed/i.test(text);
  if (!isRemote) return null;

  // Extract URL if present
  const urlMatch = text.match(/https?:\/\/[^\s<>"')\]]+/);
  const url = urlMatch ? urlMatch[0] : `https://news.ycombinator.com/item?id=${id}`;

  return {
    source: "hn-hiring",
    externalId: id,
    title: title.slice(0, 200),
    company: company.slice(0, 200),
    url,
    description: text.slice(0, 5000),
    location: location || "Remote",
    techStack: extractTechStack(text),
    postedAt: new Date(createdAt),
  };
}
