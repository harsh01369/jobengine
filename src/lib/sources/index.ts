import { SourceAdapter } from "./types";

// Job sources
import { remotive } from "./remotive";
import { remoteok } from "./remoteok";
import { weworkremotely } from "./weworkremotely";
import { himalayas } from "./himalayas";
import { jobicy } from "./jobicy";
import { arbeitnow } from "./arbeitnow";
import { hnHiring } from "./hn-hiring";
import { workingNomads } from "./working-nomads";
import { theMuse } from "./the-muse";
import { remoteco } from "./remoteco";
import { justremote } from "./justremote";
import { dynamiteJobs } from "./dynamite-jobs";
import { nodesk } from "./nodesk";
import { startupJobs } from "./startup-jobs";
import { wellfound } from "./wellfound";
import { jsearch } from "./jsearch";
import { adzuna } from "./adzuna";
import { reed } from "./reed";
import { jooble } from "./jooble";
import { findwork } from "./findwork";
import { arbeitnowExtended } from "./arbeitnow-extended";
import { ycJobs } from "./yc-jobs";
import { greenhouseBoards } from "./greenhouse-boards";
import { leverBoards } from "./lever-boards";
import { ashbyBoards } from "./ashby-boards";
import { topStartups } from "./topstartups";
import { hiringCafe } from "./hiring-cafe";
import { arcDev } from "./arc-dev";
import { dailyRemote } from "./daily-remote";
import { jobspresso } from "./jobspresso";
import { europeRemotely } from "./europe-remotely";
import { aiJobs } from "./ai-jobs";
import { crunchBoard } from "./crunchboard";
import { builtIn } from "./builtin";
import { startupJobsReal } from "./startup-jobs-real";
import { indieHackers } from "./indie-hackers";
import { hubstaffTalent } from "./hubstaff-talent";
import { landingJobs } from "./landing-jobs";
import { remoteRocketship } from "./remote-rocketship";

// Freelance sources
import { redditForhire } from "./reddit-forhire";
import { hnFreelance } from "./hn-freelance";
import { freelancerCom } from "./freelancer-com";
import { redditSlavelabour } from "./reddit-slavelabour";

// 39 JOB SOURCES — fetched on the JOB discovery cycle
export const jobSources: SourceAdapter[] = [
  // FREE (no auth needed)
  remotive,
  remoteok,
  weworkremotely,
  himalayas,
  jobicy,
  arbeitnow,
  hnHiring,
  workingNomads,
  theMuse,
  remoteco,
  justremote,
  dynamiteJobs,
  nodesk,
  startupJobs,
  wellfound,
  arbeitnowExtended,
  // ATS board aggregators (no auth)
  ycJobs,
  greenhouseBoards,
  leverBoards,
  ashbyBoards,
  topStartups,
  hiringCafe,
  arcDev,
  dailyRemote,
  jobspresso,
  europeRemotely,
  aiJobs,
  crunchBoard,
  // OPTIONAL (each requires a free API key — see .env.example)
  jsearch,
  adzuna,
  reed,
  jooble,
  findwork,
  // Additional HTML scrapers
  builtIn,
  startupJobsReal,
  indieHackers,
  hubstaffTalent,
  landingJobs,
  remoteRocketship,
];

// 4 FREELANCE SOURCES — fetched on the FREELANCE discovery cycle
export const freelanceSources: SourceAdapter[] = [
  redditForhire,
  hnFreelance,
  freelancerCom,
  redditSlavelabour,
];

export type OpportunityChannel = "JOB" | "FREELANCE";

const PER_ADAPTER_TIMEOUT_MS = 30_000;
const SLOW_ADAPTER_TIMEOUT_MS = 90_000;
const SLOW_ADAPTERS = new Set(["greenhouse-boards", "lever-boards", "ashby-boards"]);

export async function fetchAllSources(
  types?: OpportunityChannel[],
): Promise<
  {
    source: string;
    jobs: Awaited<ReturnType<SourceAdapter["fetch"]>>;
    error?: string;
  }[]
> {
  const sources: SourceAdapter[] = [];
  const activeTypes = types ?? ["JOB", "FREELANCE"];

  if (activeTypes.includes("JOB")) sources.push(...jobSources);
  if (activeTypes.includes("FREELANCE")) sources.push(...freelanceSources);

  const uniqueSources = [...new Map(sources.map((s) => [s.name, s])).values()];

  const globalStart = Date.now();

  const results = await Promise.allSettled(
    uniqueSources.map(async (adapter) => {
      console.log(`Fetching from ${adapter.name}...`);
      const start = Date.now();
      const timeoutMs = SLOW_ADAPTERS.has(adapter.name)
        ? SLOW_ADAPTER_TIMEOUT_MS
        : PER_ADAPTER_TIMEOUT_MS;

      const jobs = await Promise.race([
        adapter.fetch(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`${adapter.name} timed out after ${timeoutMs / 1000}s`)),
            timeoutMs,
          ),
        ),
      ]);

      const elapsed = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`  ${adapter.name}: ${jobs.length} results in ${elapsed}s`);
      return { source: adapter.name, jobs };
    }),
  );

  const totalElapsed = ((Date.now() - globalStart) / 1000).toFixed(1);
  const fulfilled = results.filter((r) => r.status === "fulfilled").length;
  const rejected = results.filter((r) => r.status === "rejected").length;
  console.log(`\nAll sources completed in ${totalElapsed}s (${fulfilled} ok, ${rejected} failed)`);

  return results.map((result, i) => {
    if (result.status === "fulfilled") return result.value;
    return {
      source: uniqueSources[i].name,
      jobs: [],
      error: String(result.reason),
    };
  });
}

export { type RawOpportunity, type SourceAdapter } from "./types";