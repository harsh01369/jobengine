import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// We Work Remotely — RSS feeds, highest quality remote job board
// Categories: programming, devops, design, etc.

export const weworkremotely: SourceAdapter = {
  name: "weworkremotely",

  async fetch(): Promise<RawOpportunity[]> {
    const feeds = [
      "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
      "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
      "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss",
      "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss",
    ];

    const allJobs: RawOpportunity[] = [];

    for (const feedUrl of feeds) {
      try {
        const res = await fetch(feedUrl, {
          headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
        });
        if (!res.ok) continue;
        const xml = await res.text();

        // Simple XML parsing for RSS items
        const items = xml.split("<item>").slice(1);
        for (const item of items) {
          const title = decodeEntities(extractXmlTag(item, "title"));
          const link = extractXmlTag(item, "link");
          const pubDate = extractXmlTag(item, "pubDate");
          const description = extractXmlTag(item, "description");
          const company = extractCompanyFromTitle(title);

          if (!title || !link) continue;

          allJobs.push({
            source: "weworkremotely",
            externalId: link,
            title: cleanTitle(title),
            company: company || "Unknown",
            url: link,
            description: stripHtml(description || ""),
            location: "Remote",
            techStack: extractTechStack(description || ""),
            postedAt: pubDate ? new Date(pubDate) : undefined,
          });
        }
      } catch {
        console.error(`WWR RSS fetch failed: ${feedUrl}`);
      }
    }

    return allJobs;
  },
};

function extractXmlTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tag}>|<${tag}>([\\s\\S]*?)</${tag}>`));
  return match ? (match[1] || match[2] || "").trim() : "";
}

// RSS fields are double-escaped: &lt;img&gt; not <img>, and plain text can
// contain &amp; for a literal "&" even outside any markup (e.g. in a title).
function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
}

function stripHtml(html: string): string {
  let text = decodeEntities(html);
  // Strip actual HTML tags (including imgix URLs with ixlib=rails-*)
  text = text.replace(/<[^>]*>/g, " ");
  return text.replace(/\s+/g, " ").trim();
}

function extractCompanyFromTitle(title: string): string {
  // WWR titles are often "Company: Role"
  const parts = title.split(":");
  return parts.length > 1 ? parts[0].trim() : "";
}

function cleanTitle(title: string): string {
  const parts = title.split(":");
  return parts.length > 1 ? parts.slice(1).join(":").trim() : title;
}
