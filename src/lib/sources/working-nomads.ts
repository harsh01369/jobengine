import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Working Nomads — Free JSON API, no auth, curated remote jobs
// https://www.workingnomads.com/api/exposed_jobs/

interface WorkingNomadsJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  description: string;
  category_name: string;
  tags: string;
  location: string;
  pub_date: string;
}

export const workingNomads: SourceAdapter = {
  name: "working-nomads",

  async fetch(): Promise<RawOpportunity[]> {
    try {
      const res = await fetch("https://www.workingnomads.com/api/exposed_jobs/", {
        headers: { "User-Agent": "jobengine/0.1 (job-search-tool)" },
      });
      if (!res.ok) return [];
      const jobs = (await res.json()) as WorkingNomadsJob[];

      return jobs
        .filter((job) => {
          const cat = job.category_name?.toLowerCase() || "";
          return (
            cat.includes("development") ||
            cat.includes("design") ||
            cat.includes("data") ||
            cat.includes("devops") ||
            cat.includes("machine learning")
          );
        })
        .map((job) => ({
          source: "working-nomads",
          externalId: String(job.id),
          title: job.title || "Untitled role",
          company: job.company_name || "Unknown",
          url: job.url,
          description: job.description || "",
          location: job.location || "Remote",
          techStack: [
            ...extractTechStack(job.description || ""),
            ...(job.tags ? job.tags.split(",").map((t) => t.trim()) : []),
          ],
          postedAt: job.pub_date ? new Date(job.pub_date) : undefined,
        }));
    } catch {
      console.error("Working Nomads fetch failed");
      return [];
    }
  },
};
