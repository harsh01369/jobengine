# JobEngine

Open-source job search OS. Aggregates 39+ job boards into one feed, scores every listing against your profile, and stores everything in Postgres so you can review at your own pace instead of refreshing 12 tabs.

Self-hosted. Single binary deployment. No login wall. No tracking.

## Why

Every job board has 5% of the listings you actually want. The other 95% is filler. JobEngine pulls from all of them at once, applies your skills/salary/region filters, and ranks what survives.

## What's in the box

- **39 job sources** — Remotive, RemoteOK, WeWorkRemotely, Himalayas, Wellfound, YC jobs, Greenhouse/Lever/Ashby ATS boards across ~70 companies, Hacker News "Who is Hiring", JSearch, Adzuna, Reed, Jooble, plus 26 more
- **4 freelance sources** — Reddit r/forhire, HN Freelancer threads, Freelancer.com, Reddit r/slavelabour
- **Configurable scoring engine** — weights skill match (30%), title match (20%), level fit (15%), remote signal (15%), AI bonus (10%), freshness (10%), plus penalties for wrong-stack JDs and senior-only postings
- **User profile** — skills, salary by currency, target/excluded regions, dealbreakers, blacklisted companies, startup signals. All tunable from Prisma Studio in v0.1 (settings UI lands in v0.2)
- **Postgres backed** — Prisma ORM, dedupe by normalised title+company hash, status pipeline (NEW → REVIEWED → APPLIED → INTERVIEW → OFFER)

## Quickstart

```bash
git clone https://github.com/YOUR_USERNAME/jobengine.git
cd jobengine
cp .env.example .env
# Set DATABASE_URL (Supabase, Neon, Railway, or local Postgres)
# Set GROQ_API_KEY (free tier at console.groq.com)

npm install
npm run db:push           # create tables
npm run seed:profile      # seed default user profile
npm run discover          # fetch first batch of jobs from all 39+ sources

npm run dev               # open http://localhost:3000
```

The default profile ships with React/TypeScript/Node/Python full-stack defaults. Edit it in Prisma Studio:

```bash
npm run db:studio
# Opens at http://localhost:5555 — edit the UserProfile row
```

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── discover/route.ts          # POST: fetch from all sources, score, upsert
│   │   └── opportunities/route.ts     # GET: filtered listing
│   ├── opportunities/page.tsx         # Browse scored opportunities
│   ├── applications/page.tsx          # Track sent applications
│   ├── settings/page.tsx              # View current profile config
│   └── page.tsx                       # Dashboard
├── lib/
│   ├── sources/                       # 43 adapters implementing SourceAdapter interface
│   ├── scoring/job-scorer.ts          # Pure scoring function (config -> score)
│   ├── config/
│   │   ├── default-profile.ts         # Shipped defaults
│   │   ├── loader.ts                  # Reads UserProfile row, falls back to defaults
│   │   └── types.ts                   # ScoringConfig + ApplicantProfile interfaces
│   ├── ats/                           # ATS form fillers (Greenhouse, Lever, Ashby, generic)
│   ├── ai/groq.ts                     # Groq LLM client (cover letters, JD analysis)
│   ├── db.ts                          # Prisma singleton + connection retry
│   └── dedup.ts                       # Normalised title+company hash
├── scripts/
│   ├── discover.ts                    # CLI entry — same logic as /api/discover
│   └── seed-profile.ts                # Idempotent default profile seeder
└── prisma/schema.prisma               # Opportunity, Application, FollowUp, InterviewPrep,
                                       # UserProfile, UserProject, UserCVData
```

The scoring engine is a pure function. Pass in a `ScoringConfig` plus the job fields, get back a numeric score and a breakdown. No global state, no surprise imports. Easy to unit test, easy to swap for an LLM scorer later.

## Configuration

All scoring inputs live in the `UserProfile` table. Set them via Prisma Studio or by editing the seed script.

Key fields:

| Field | Effect on scoring |
|---|---|
| `coreSkills` | +3 weight per match, scored against title + description + techStack |
| `strongSkills` | +2 weight per match |
| `bonusSkills` | +1 weight per match |
| `avoidSkills` | -0.3 if in title, -0.15 in first 200 chars, -0.03 elsewhere |
| `aiSkills` | Up to +10% bonus when JD mentions 3+ AI/LLM terms |
| `targetTitles` | Full match → 1.0 title score; mention in body → 0.5 |
| `rejectLevels` | Hard reject if in title (Principal, Staff, Director, etc.) |
| `softRejectLevels` | Hard reject unless 2+ startup signals present |
| `rejectExperience` | Hard reject if "6+ years" / "8+ years" appears |
| `dealbreakers` | Hard reject (on-site only, security clearance, unpaid) |
| `excludedRegions` | Hard reject if region name appears anywhere |
| `blacklistedCompanies` | Hard reject (known resume-harvest spam) |
| `startupSignals` | 2+ matches softens senior penalty, up to +8% bonus |

## Adding a new source

Implement the `SourceAdapter` interface:

```ts
// src/lib/sources/my-board.ts
import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

export const myBoard: SourceAdapter = {
  name: "my-board",
  async fetch(): Promise<RawOpportunity[]> {
    const res = await fetch("https://api.example.com/jobs");
    const data = await res.json();
    return data.map((job: any) => ({
      source: "my-board",
      externalId: job.id,
      title: job.title,
      company: job.company,
      url: job.url,
      description: job.description,
      location: job.location,
      techStack: extractTechStack(job.description),
      postedAt: new Date(job.posted_at),
      type: "JOB",
    }));
  },
};
```

Register it in `src/lib/sources/index.ts` under `jobSources` or `freelanceSources`. That's it — the discover cycle picks it up automatically.

## Status

**v0.1 (you are here)**

- [x] Job aggregation across 43 sources
- [x] Pure-function scoring engine
- [x] User-configurable profile via Postgres
- [x] Dashboard + opportunities browser + settings viewer

**v0.2 (next)**

- [ ] Settings edit UI (currently view-only in dashboard, edit via Prisma Studio)
- [ ] Live scoring preview (change a skill weight, watch top jobs re-rank)
- [ ] AI cover letter generation (Groq)
- [ ] ATS auto-apply via Playwright (Greenhouse, Lever, Ashby)

**v0.3**

- [ ] Chrome extension for manual ATS form-fill on supported boards
- [ ] CV tailoring from `UserProject` + `UserCVData`
- [ ] Interview prep generator with STAR story matching

## License

MIT