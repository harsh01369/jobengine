import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Reddit r/forhire: Free JSON API, filter [Hiring] posts
// High quality freelance/contract opportunities
//
// KNOWN BROKEN as of 2026-11-29: www.reddit.com/....json now returns HTTP
// 403 for an unauthenticated request regardless of User-Agent string tried
// (a generic one, the exact one below, and a Reddit-API-style
// "platform:appid:version (by /u/user)" one all got the same 403).
// old.reddit.com/....json returns 200 but redirects to a login page
// (reason=lor2) rather than JSON. This looks like Reddit now requires
// OAuth for this endpoint rather than a solvable User-Agent/format issue —
// fixing it for real would mean implementing Reddit OAuth, out of scope
// for a source adapter.

interface RedditPost {
  data: {
    id: string;
    title: string;
    selftext: string;
    permalink: string;
    created_utc: number;
    link_flair_text: string | null;
    author: string;
  };
}

export const redditForhire: SourceAdapter = {
  name: "reddit-forhire",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://www.reddit.com/r/forhire/search.json?q=flair%3AHiring&sort=new&restrict_sr=1&limit=100",
        {
          headers: {
            "User-Agent": "jobengine/0.1 (open-source job aggregator)",
          },
        }
      );
      if (!res.ok) return [];
      const data = await res.json() as { data: { children: RedditPost[] } };

      const jobs: RawOpportunity[] = [];

      for (const child of data.data.children) {
        const post = child.data;

        // Only [Hiring] posts, skip [For Hire] and [Offer]
        if (!post.link_flair_text || !post.link_flair_text.toLowerCase().includes("hiring")) continue;
        if (!post.title || !post.selftext) continue;
        if (/^\[for\s*hire\]/i.test(post.title)) continue;
        if (/offering my services|looking for.*work|seeking.*position|freelance opportunities/i.test(post.title)) continue;

        // Skip very short posts (low effort)
        if (post.selftext.length < 100) continue;

        const combined = `${post.title} ${post.selftext}`;

        // Parse budget from title (common format: [Hiring] (Online) Need X - $500-1000)
        const budgetMatch = combined.match(/\$[\d,]+(?:\s*[-–]\s*\$?[\d,]+)?(?:\s*\/\s*(?:hr|hour|month|week))?/i);
        const budget = budgetMatch ? budgetMatch[0] : undefined;

        // Parse duration hints
        let duration: string | undefined;
        if (/\b(?:ongoing|long[- ]term)\b/i.test(combined)) duration = "ongoing";
        else if (/\b(?:1|one)\s*(?:week|wk)\b/i.test(combined)) duration = "1 week";
        else if (/\b(?:2|two|few)\s*(?:weeks|wks)\b/i.test(combined)) duration = "2-3 weeks";
        else if (/\b(?:1|one)\s*month\b/i.test(combined)) duration = "1 month";
        else if (/\b(?:2|3|few)\s*months?\b/i.test(combined)) duration = "2-3 months";

        jobs.push({
          source: "reddit-forhire",
          externalId: post.id,
          title: post.title.replace(/\[Hiring\]\s*/i, "").replace(/\(Online\)\s*/i, "").trim(),
          company: `u/${post.author}`,
          url: `https://www.reddit.com${post.permalink}`,
          description: post.selftext.slice(0, 5000),
          location: "Remote",
          techStack: extractTechStack(combined),
          postedAt: new Date(post.created_utc * 1000),
          type: "FREELANCE",
          budget,
          duration,
          projectType: budget?.includes("/hr") || budget?.includes("/hour") ? "hourly" : "fixed-price",
        });
      }

      return jobs;
    } catch {
      console.error("Reddit r/forhire fetch failed");
      return [];
    }
  },
};
