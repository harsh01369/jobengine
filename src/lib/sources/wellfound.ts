import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

// Wellfound (formerly AngelList Talent)
// Primary: GraphQL API (reverse-engineered, operation: JobSearchResultsX)
// Fallback: HTML scraping of role listing pages with __NEXT_DATA__ extraction
// Protected by DataDome + Cloudflare — may return 403 without valid session cookies

// Realistic Chrome 131 on Windows 11 headers
const BROWSER_HEADERS: Record<string, string> = {
  Accept: "*/*",
  "Accept-Encoding": "gzip, deflate, br, zstd",
  "Accept-Language": "en-GB,en-US;q=0.9,en;q=0.8",
  "Cache-Control": "no-cache",
  "Content-Type": "application/json",
  Origin: "https://wellfound.com",
  Pragma: "no-cache",
  Priority: "u=1, i",
  Referer: "https://wellfound.com/jobs",
  "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "same-origin",
  "Sec-Fetch-Site": "same-origin",
  "Sec-Gpc": "1",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "X-Angellist-D-Client-Referrer-Resource": "/jobs",
  "X-Apollo-Operation-Name": "JobSearchResultsX",
  "X-Requested-With": "XMLHttpRequest",
  "Apollographql-Client-Name": "talent-web",
};

// Separate headers for HTML page fetching (fallback approach)
const HTML_HEADERS: Record<string, string> = {
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Encoding": "gzip, deflate, br, zstd",
  "Accept-Language": "en-GB,en-US;q=0.9,en;q=0.8",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  Referer: "https://wellfound.com/",
  "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "same-origin",
  "Sec-Fetch-User": "?1",
  "Sec-Gpc": "1",
  "Upgrade-Insecure-Requests": "1",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const ROLE_QUERIES = [
  "React Developer",
  "TypeScript Developer",
  "Full Stack Developer",
  "Frontend Developer",
  "Node.js Developer",
  "AI Engineer",
];

const ROLE_SLUGS = [
  "react-developer",
  "typescript-developer",
  "full-stack-developer",
  "frontend-developer",
  "node-js-developer",
  "ai-engineer",
];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const wellfound: SourceAdapter = {
  name: "wellfound",

  async fetch(): Promise<RawOpportunity[]> {
    // Try GraphQL first, fall back to HTML scraping
    let jobs = await fetchViaGraphQL();

    if (jobs.length === 0) {
      console.log(
        "  wellfound: GraphQL returned 0 jobs, trying HTML fallback..."
      );
      jobs = await fetchViaHTML();
    }

    if (jobs.length === 0) {
      console.log(
        "  wellfound: both strategies returned 0 jobs (likely blocked by DataDome/Cloudflare)"
      );
    }

    // Deduplicate by externalId
    const seen = new Set<string>();
    return jobs.filter((job) => {
      if (seen.has(job.externalId)) return false;
      seen.add(job.externalId);
      return true;
    });
  },
};

// ---------------------------------------------------------------------------
// Strategy 1: GraphQL API (reverse-engineered from Wellfound's frontend)
// ---------------------------------------------------------------------------
async function fetchViaGraphQL(): Promise<RawOpportunity[]> {
  const allJobs: RawOpportunity[] = [];

  for (const roleTitle of ROLE_QUERIES) {
    try {
      const payload = {
        operationName: "JobSearchResultsX",
        variables: {
          filterConfigurationInput: {
            page: 1,
            customJobTitles: [roleTitle],
            remotePreference: "REMOTE_OPEN",
            equity: { min: null, max: null },
            salary: { min: null, max: null },
            yearsExperience: { min: null, max: null },
          },
        },
        extensions: {
          operationId:
            "tfe/2aeb9d7cc572a94adfe2b888b32e64eb8b7fb77215b168ba4256b08f9a94f37b",
        },
      };

      const res = await fetch("https://wellfound.com/graphql", {
        method: "POST",
        headers: BROWSER_HEADERS,
        body: JSON.stringify(payload),
      });

      if (res.status === 403) {
        console.error(
          `  wellfound: GraphQL 403 for "${roleTitle}" — blocked by bot protection`
        );
        continue;
      }

      if (!res.ok) {
        console.error(
          `  wellfound: GraphQL ${res.status} for "${roleTitle}"`
        );
        continue;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let data: any;
      try {
        data = await res.json();
      } catch {
        // Response may be Brotli-encoded binary; skip if we can't parse JSON
        console.error(
          `  wellfound: GraphQL response for "${roleTitle}" not parseable as JSON`
        );
        continue;
      }

      const edges =
        data?.data?.talent?.jobSearchResults?.startups?.edges ?? [];

      for (const edge of edges) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const node = edge?.node as Record<string, any> | undefined;
        if (!node) continue;

        const jobs = extractGraphQLJobs(node);
        allJobs.push(...jobs);
      }
    } catch (err) {
      console.error(
        `  wellfound: GraphQL error for "${roleTitle}":`,
        err instanceof Error ? err.message : err
      );
    }

    // Respectful delay between requests
    await delay(500);
  }

  return allJobs;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractGraphQLJobs(node: Record<string, any>): RawOpportunity[] {
  const results: RawOpportunity[] = [];
  const typename = node.__typename;

  if (typename === "StartupSearchResult" || typename === "PromotedResult") {
    const company =
      typename === "PromotedResult"
        ? node.promotedStartup ?? node
        : node;

    const listings = company.highlightedJobListings ?? [];
    const companyName = String(company.name ?? "Unknown");
    const companySlug = String(company.slug ?? "");

    for (const listing of listings) {
      const title = String(listing.title ?? "");
      const compensation = listing.compensation ?? "";
      const listingSlug = listing.slug ?? listing.id ?? "";
      const description = String(listing.description ?? listing.snippet ?? "");

      results.push({
        source: "wellfound",
        externalId: `wf-${listingSlug}`,
        title,
        company: companyName,
        companyUrl: companySlug
          ? `https://wellfound.com/company/${companySlug}`
          : undefined,
        url: listingSlug
          ? `https://wellfound.com/jobs/${listingSlug}`
          : `https://wellfound.com/company/${companySlug}`,
        description,
        location: "Remote",
        salary: compensation || undefined,
        techStack: extractTechStack(`${title} ${description}`),
      });
    }
  } else if (typename === "FeaturedStartups") {
    for (const featured of node.featuredStartups ?? []) {
      const company = featured.promotedStartup ?? featured;
      const listings = company.highlightedJobListings ?? [];
      const companyName = String(company.name ?? "Unknown");
      const companySlug = String(company.slug ?? "");

      for (const listing of listings) {
        const title = String(listing.title ?? "");
        const compensation = listing.compensation ?? "";
        const listingSlug = listing.slug ?? listing.id ?? "";
        const description = String(
          listing.description ?? listing.snippet ?? ""
        );

        results.push({
          source: "wellfound",
          externalId: `wf-${listingSlug}`,
          title,
          company: companyName,
          companyUrl: companySlug
            ? `https://wellfound.com/company/${companySlug}`
            : undefined,
          url: listingSlug
            ? `https://wellfound.com/jobs/${listingSlug}`
            : `https://wellfound.com/company/${companySlug}`,
          description,
          location: "Remote",
          salary: compensation || undefined,
          techStack: extractTechStack(`${title} ${description}`),
        });
      }
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Strategy 2: HTML scraping with __NEXT_DATA__ / apolloState extraction
// ---------------------------------------------------------------------------
async function fetchViaHTML(): Promise<RawOpportunity[]> {
  const allJobs: RawOpportunity[] = [];

  for (const slug of ROLE_SLUGS) {
    try {
      const res = await fetch(`https://wellfound.com/role/r/${slug}`, {
        headers: HTML_HEADERS,
      });

      if (res.status === 403) {
        console.error(
          `  wellfound: HTML 403 for /role/r/${slug} — blocked by bot protection`
        );
        continue;
      }

      if (!res.ok) {
        console.error(`  wellfound: HTML ${res.status} for /role/r/${slug}`);
        continue;
      }

      const html = await res.text();

      // Try __NEXT_DATA__ extraction first
      const nextDataJobs = extractFromNextData(html, slug);
      if (nextDataJobs.length > 0) {
        allJobs.push(...nextDataJobs);
        await delay(500);
        continue;
      }

      // Try apolloState extraction (alternative data path)
      const apolloJobs = extractFromApolloState(html, slug);
      if (apolloJobs.length > 0) {
        allJobs.push(...apolloJobs);
      }
    } catch (err) {
      console.error(
        `  wellfound: HTML error for /role/r/${slug}:`,
        err instanceof Error ? err.message : err
      );
    }

    await delay(500);
  }

  return allJobs;
}

function extractFromNextData(html: string, _slug: string): RawOpportunity[] {
  const jobs: RawOpportunity[] = [];

  const nextDataMatch = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([^<]*)<\/script>/
  );
  if (!nextDataMatch) return jobs;

  try {
    const nextData = JSON.parse(nextDataMatch[1]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pageProps = (nextData as any)?.props?.pageProps;
    if (!pageProps) return jobs;

    // Try all known data paths (Wellfound changes structure periodically)
    const possiblePaths = [
      pageProps.listings,
      pageProps.jobListings,
      pageProps.results,
      pageProps.seoLandingPage?.jobListings,
      pageProps.jobSearchResults?.startups?.edges,
    ] as unknown[][];

    for (const listings of possiblePaths) {
      if (!Array.isArray(listings)) continue;

      for (const listing of listings) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const l = listing as Record<string, any>;
        const node = l.node ?? l; // Handle GraphQL edge format
        const startup = node.startup ?? node;
        const compensation = node.compensation as
          | Record<string, unknown>
          | undefined;

        const isRemote =
          node.remote ||
          String(node.location_names ?? "")
            .toLowerCase()
            .includes("remote") ||
          String(node.locationNames ?? "")
            .toLowerCase()
            .includes("remote");

        if (!isRemote) continue;

        const title = String(node.title ?? node.name ?? "");
        const company = String(
          startup?.name ?? node.companyName ?? "Unknown"
        );
        const slug = node.slug ?? node.id ?? String(Math.random());
        const desc = String(node.description ?? node.snippet ?? "");
        const skills = Array.isArray(node.tags)
          ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
            node.tags.map((t: any) =>
              typeof t === "string" ? t : t?.name ?? ""
            )
          : [];

        jobs.push({
          source: "wellfound",
          externalId: `wf-${slug}`,
          title,
          company,
          companyUrl: startup?.website_url
            ? String(startup.website_url)
            : startup?.slug
              ? `https://wellfound.com/company/${startup.slug}`
              : undefined,
          url: `https://wellfound.com/jobs/${slug}`,
          description: desc,
          location: "Remote",
          salary: compensation
            ? `${compensation.min ?? ""}–${compensation.max ?? ""} ${compensation.currency ?? ""}`
            : undefined,
          techStack: extractTechStack(
            `${title} ${desc} ${skills.join(" ")}`
          ),
        });
      }

      if (jobs.length > 0) break;
    }
  } catch {
    // JSON parse failed or structure changed — fail silently
  }

  return jobs;
}

function extractFromApolloState(
  html: string,
  _slug: string
): RawOpportunity[] {
  const jobs: RawOpportunity[] = [];

  // Apollo GraphQL cache is sometimes embedded differently
  const nextDataMatch = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([^<]*)<\/script>/
  );
  if (!nextDataMatch) return jobs;

  try {
    const nextData = JSON.parse(nextDataMatch[1]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const apolloState = (nextData as any)?.props?.pageProps?.apolloState?.data;
    if (!apolloState || typeof apolloState !== "object") return jobs;

    // Apollo state is a flat graph: keys like "JobListing:12345" contain the data
    // Collect all job listings and their associated startups
    const startups: Record<string, Record<string, unknown>> = {};
    const listings: Record<string, Record<string, unknown>> = {};

    for (const [key, value] of Object.entries(apolloState)) {
      if (typeof value !== "object" || value === null) continue;
      const v = value as Record<string, unknown>;

      if (key.startsWith("StartupResult:") || key.startsWith("Startup:")) {
        startups[key] = v;
      }
      if (key.startsWith("JobListing:") || key.startsWith("JobPost:")) {
        listings[key] = v;
      }
    }

    for (const [_key, listing] of Object.entries(listings)) {
      const title = String(listing.title ?? "");
      const desc = String(listing.description ?? listing.snippet ?? "");
      const slug = String(listing.slug ?? listing.id ?? Math.random());
      const compensation = listing.compensation as
        | Record<string, unknown>
        | undefined;
      const remotePolicy = String(
        listing.remote ?? listing.locationNames ?? ""
      );

      const isRemote =
        listing.remote === true ||
        remotePolicy.toLowerCase().includes("remote");
      if (!isRemote) continue;

      // Resolve company reference
      const startupRef = listing.startup as
        | Record<string, unknown>
        | undefined;
      let company = "Unknown";
      let companyUrl: string | undefined;

      if (
        startupRef &&
        "__ref" in startupRef &&
        typeof startupRef.__ref === "string"
      ) {
        const startupData = startups[startupRef.__ref];
        if (startupData) {
          company = String(startupData.name ?? "Unknown");
          companyUrl = startupData.slug
            ? `https://wellfound.com/company/${startupData.slug}`
            : undefined;
        }
      } else if (startupRef && "name" in startupRef) {
        company = String(startupRef.name ?? "Unknown");
      }

      const skills = Array.isArray(listing.tags)
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          listing.tags.map((t: any) =>
            typeof t === "string" ? t : t?.name ?? ""
          )
        : [];

      jobs.push({
        source: "wellfound",
        externalId: `wf-${slug}`,
        title,
        company,
        companyUrl,
        url: `https://wellfound.com/jobs/${slug}`,
        description: desc,
        location: "Remote",
        salary: compensation
          ? `${compensation.min ?? ""}–${compensation.max ?? ""} ${compensation.currency ?? ""}`
          : undefined,
        techStack: extractTechStack(`${title} ${desc} ${skills.join(" ")}`),
      });
    }
  } catch {
    // Apollo state extraction failed — fail silently
  }

  return jobs;
}
