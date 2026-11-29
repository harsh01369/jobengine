import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Reddit r/slavelabour: Free JSON API, filter [Task] posts
// Lower-budget tasks but high volume. Skip tasks under $50.
//
// KNOWN BROKEN as of 2026-11-29: shares the exact same root cause as
// reddit-forhire.ts — Reddit's JSON endpoint now returns 403 unauthenticated
// regardless of User-Agent, and old.reddit.com redirects to a login page.
// See that file for the full verification notes.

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

const MIN_BUDGET = 50;

export const redditSlavelabour: SourceAdapter = {
  name: "reddit-slavelabour",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch(
        "https://www.reddit.com/r/slavelabour/search.json?q=flair%3ATask&sort=new&restrict_sr=1&limit=100",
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

        if (!post.link_flair_text || !post.link_flair_text.toLowerCase().includes("task")) continue;
        if (!post.title || post.selftext.length < 50) continue;
        // Skip [Offer] posts that slipped through flair search
        if (/^\[offer\]/i.test(post.title)) continue;
        if (/offering my services|looking for.*work/i.test(post.title)) continue;

        const combined = `${post.title} ${post.selftext}`;

        // Must be tech-related
        const techStack = extractTechStack(combined);
        if (techStack.length === 0) continue;

        // Parse budget
        const budgetMatch = combined.match(/\$(\d[\d,]*)/);
        const budgetNum = budgetMatch ? parseInt(budgetMatch[1].replace(/,/g, "")) : 0;

        // Skip very low budget tasks
        if (budgetNum > 0 && budgetNum < MIN_BUDGET) continue;

        const budget = budgetMatch ? budgetMatch[0] : undefined;

        jobs.push({
          source: "reddit-slavelabour",
          externalId: post.id,
          title: post.title.replace(/\[Task\]\s*/i, "").trim(),
          company: `u/${post.author}`,
          url: `https://www.reddit.com${post.permalink}`,
          description: post.selftext.slice(0, 5000),
          location: "Remote",
          techStack,
          postedAt: new Date(post.created_utc * 1000),
          type: "FREELANCE",
          budget,
          projectType: "fixed-price",
        });
      }

      return jobs;
    } catch {
      console.error("Reddit r/slavelabour fetch failed");
      return [];
    }
  },
};
