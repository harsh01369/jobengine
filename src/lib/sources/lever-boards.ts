import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Lever ATS Aggregator — Fetches jobs from popular startup Lever boards
// Each company has a public API at api.lever.co/v0/postings/{slug}
//
// KNOWN BROKEN as of 2026-11-29: every company slug below returns 404
// ("Document not found") from api.lever.co, not just a few — tested the
// full list plus more than a dozen other known Lever customers not in it.
// Web search found no public deprecation notice and other sources report
// the endpoint working for other boards, so this may be specific to this
// slug list going stale, a host/region change (some accounts resolve on
// api.eu.lever.co instead), or a Lever-side change not yet documented
// anywhere public. The adapter fails closed (returns 0 results, 0
// errors) rather than crashing discovery, so this has been silently
// contributing nothing to every discover run. Needs a fresh slug list
// and a check against the current API host before it's worth re-enabling.

interface LeverPosting {
  id: string;
  text: string; // Job title
  categories: {
    team?: string;
    location?: string;
    commitment?: string;
    department?: string;
  };
  hostedUrl: string;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  createdAt: number;
}

// Verified Lever board slugs (tested to return jobs as of 2026)
const LEVER_COMPANIES = [
  "ontra", "postscript", "dutchie", "recidiviz", "fleetio",
  "niche", "kustomer", "relativity", "handshake", "vanta",
  "samsara", "weights-and-biases", "materialize", "livekit", "bentoml",
  "codecrafters", "fern-inc", "knock", "pieces-app", "propelauth",
  "campfire-bio", "prefect", "wandb", "langchain", "render",
];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Filter for engineering/tech roles
const TECH_TEAM_RE = /engineer/i;
const TECH_TITLE_RE =
  /engineer|developer|devops|sre|infrastructure|platform|frontend|backend|fullstack|full.stack|data|cloud|security|architect|ml\b|ai\b|machine.learn/i;

export const leverBoards: SourceAdapter = {
  name: "lever-boards",

  async fetch(): Promise<RawOpportunity[]> {
    const allJobs: RawOpportunity[] = [];

    for (const slug of LEVER_COMPANIES) {
      try {
        const res = await fetch(
          `https://api.lever.co/v0/postings/${slug}?mode=json`,
          {
            headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!res.ok) {
          await delay(300);
          continue;
        }

        const postings = (await res.json()) as LeverPosting[];
        if (!Array.isArray(postings)) {
          await delay(300);
          continue;
        }

        for (const posting of postings) {
          // Filter: must be engineering team OR have tech keyword in title
          const isEngTeam = posting.categories?.team
            ? TECH_TEAM_RE.test(posting.categories.team)
            : false;
          const isTechTitle = TECH_TITLE_RE.test(posting.text);

          if (!isEngTeam && !isTechTitle) continue;

          const description = posting.descriptionPlain || "";
          const location =
            posting.categories?.location || "Remote";

          allJobs.push({
            source: "lever-boards",
            externalId: `lever-${slug}-${posting.id}`,
            title: posting.text || "Untitled role",
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            url: posting.hostedUrl,
            description: description.slice(0, 5000),
            location,
            salary: undefined,
            techStack: extractTechStack(
              `${posting.text} ${description}`
            ),
            postedAt: posting.createdAt
              ? new Date(posting.createdAt)
              : undefined,
          });
        }

        await delay(300);
      } catch {
        // Skip failed companies
        await delay(300);
        continue;
      }
    }

    return allJobs;
  },
};
