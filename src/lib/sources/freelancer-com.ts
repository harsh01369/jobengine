import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Freelancer.com: Active projects API
// Optionally authenticated with FREELANCER_API_TOKEN, but the "active
// projects" endpoint used below genuinely works unauthenticated too
// (confirmed live, 2026-11-29: 50 real projects with no token at all).
//
// FIXED 2026-11-29: this file's own comment always said "falls back to
// the public endpoint if no token," but the code never actually did that —
// it returned an empty array immediately whenever FREELANCER_API_TOKEN
// wasn't set, which on a fresh clone is always, so this source silently
// never ran for anyone. Now it always attempts the fetch and only adds
// the auth header when a token happens to be configured.

interface FreelancerProject {
  id: number;
  title: string;
  seo_url: string;
  description: string;
  currency: { code: string };
  budget: { minimum: number; maximum: number };
  jobs: { name: string }[];
  bid_stats: { bid_count: number };
  owner: {
    username: string;
    employer_reputation?: { overall: number };
  };
  time_submitted: number;
  type: string; // "fixed" | "hourly"
  hourly_project_info?: { commitment: { hours: number; interval: string } };
}

const SKILL_IDS: Record<string, number> = {
  javascript: 3,
  react: 2175,
  typescript: 2216,
  "node.js": 1095,
  python: 13,
  html: 12,
  css: 9,
  "full stack": 2189,
};

export const freelancerCom: SourceAdapter = {
  name: "freelancer-com",

  async fetch(): Promise<RawOpportunity[]> {
    const token = process.env.FREELANCER_API_TOKEN;
    const allJobs: RawOpportunity[] = [];
    const skillIds = Object.values(SKILL_IDS);

    try {
      const params = new URLSearchParams({
        "jobs[]": skillIds.join(","),
        full_description: "true",
        limit: "50",
        sort_field: "time_submitted",
        compact: "false",
        project_types: "fixed,hourly",
      });

      const headers: Record<string, string> = {
        "User-Agent": "jobengine/0.1 (job-search-tool)",
      };
      if (token) headers["freelancer-oauth-v1"] = token;

      const res = await fetch(
        `https://www.freelancer.com/api/projects/0.1/projects/active?${params}`,
        { headers },
      );
      if (!res.ok) {
        console.error(`  freelancer-com: API returned ${res.status}`);
        return [];
      }

      const data = await res.json() as { result: { projects: FreelancerProject[] } };

      for (const project of data.result?.projects || []) {
        const budgetStr = project.budget
          ? `${project.currency?.code || "$"}${project.budget.minimum} - ${project.currency?.code || "$"}${project.budget.maximum}`
          : undefined;

        const skills = project.jobs?.map(j => j.name) || [];
        const descText = project.description || project.title;

        allJobs.push({
          source: "freelancer-com",
          externalId: String(project.id),
          title: project.title || "Untitled project",
          company: project.owner?.username || "Unknown",
          url: `https://www.freelancer.com/projects/${project.seo_url}`,
          description: descText,
          location: "Remote",
          techStack: [...extractTechStack(descText), ...skills],
          postedAt: new Date(project.time_submitted * 1000),
          type: "FREELANCE",
          budget: budgetStr,
          projectType: project.type === "hourly" ? "hourly" : "fixed-price",
          clientRating: project.owner?.employer_reputation?.overall,
          proposalCount: project.bid_stats?.bid_count,
        });
      }
    } catch {
      console.error("Freelancer.com fetch failed");
    }

    return allJobs;
  },
};
