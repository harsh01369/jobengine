# JobEngine

Open-source job search OS. Aggregates 43 job and freelance boards into one feed, scores every listing against your profile, generates a tailored CV per role, drafts a cover letter, and auto-fills the application form on supported ATS platforms.

Self-hosted. Single binary deployment. No login wall. No tracking.

## Why

Every job board has 5% of the listings you actually want. The other 95% is filler. JobEngine pulls from all of them at once, applies your skills/salary/region filters, ranks what survives, and then helps you actually apply.

## What ships in v0.1

- **43 sources** (39 jobs + 4 freelance) — Remotive, RemoteOK, WeWorkRemotely, Himalayas, Wellfound, YC jobs, Greenhouse/Lever/Ashby ATS boards across ~70 companies, Hacker News Who-is-Hiring, JSearch, Adzuna, Reed, Jooble, plus 30 more
- **Configurable scoring engine** — weights skill match (30%), title match (20%), level fit (15%), remote signal (15%), AI bonus (10%), freshness (10%), plus penalties for wrong-stack JDs and senior-only postings
- **JD keyword extractor** — regex + dictionary covering 80+ tech terms, identifies which listed skills the user has and which they're missing
- **Tailored CV generator** — pdf-lib renders a single-page ATS-friendly PDF, reorders experience bullets and projects by JD keyword overlap so the relevant work appears first
- **AI cover letter** — Groq Llama 3.3 70B drafts a 150-200 word letter that references 1-2 of the user's actual projects, picked by domain + tech-stack match against the JD
- **ATS auto-apply** — Playwright handlers for Greenhouse, Lever, Ashby, plus a generic fallback. Defaults to fill-but-don't-submit so the user reviews before sending
- **Postgres backed** — Prisma ORM, dedupe by normalised title+company hash, full pipeline status (NEW → REVIEWED → APPLIED → INTERVIEW → OFFER)

## Quickstart

Requires Node 20+, npm, and Docker (or your own Postgres elsewhere).

```bash
git clone <YOUR_FORK_URL>
cd jobengine
cp .env.example .env

# Start a local Postgres in Docker (port 5433 to avoid clashing with other instances)
docker compose up -d

# Get a free GROQ_API_KEY from https://console.groq.com (needed for cover letters)
# Edit .env and paste it into GROQ_API_KEY=

npm install
npx playwright install chromium    # ATS handlers need a real browser, ~200 MB one-time download

npm run db:push                    # create tables
npm run seed:profile               # bootstrap a starter UserProfile + sample project + CV stub
npm run discover                   # fetch first batch of jobs from all 43 sources (3-5 min)

npm run dev                        # open http://localhost:3000
```

Prefer hosted Postgres? Update `DATABASE_URL` in `.env` to point at Neon, Supabase, Railway, or any Postgres 14+ and skip `docker compose up`.

Replace the seed placeholders with your real data:

```bash
npm run db:studio                  # Prisma Studio at http://localhost:5555
```

Edit the rows in `UserProfile`, `UserProject`, and `UserCVData`. The scoring engine reads UserProfile on every discover run; the CV/cover letter pipelines read UserProject + UserCVData on every apply.

## How the apply flow works

Once you have opportunities in your dashboard:

1. Click **Tailored CV** on any opportunity card — downloads a PDF with your experience bullets reordered by JD keyword overlap
2. Click **Generate cover letter** — Groq picks the 2 most relevant projects from your `UserProject` rows, drafts a 4-paragraph letter using the keywords surfaced from the JD
3. Click **Auto-apply** — Playwright opens the ATS form (Greenhouse / Lever / Ashby / generic), uploads the tailored CV, pastes the cover letter, fills work-auth + sponsorship + start-date questions, then stops. You review the filled form and click Submit yourself. Tick "submit too (advanced)" if you trust the handler on this platform.

Default `autoSubmit: false` is intentional — first-time users should verify form fills correctly before letting it submit hands-off.

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── discover/route.ts                        # POST: fetch + score + upsert
│   │   ├── opportunities/route.ts                   # GET: filtered listing
│   │   ├── cv/download/[opportunityId]/route.ts     # GET: tailored CV PDF
│   │   ├── ai/cover-letter/[opportunityId]/route.ts # POST: Groq cover letter
│   │   └── application/auto-apply/[opportunityId]/route.ts  # POST: full apply flow
│   ├── opportunities/page.tsx                       # Browse + apply UI
│   ├── applications/page.tsx                        # Track sent applications
│   ├── settings/page.tsx                            # View active profile config
│   └── page.tsx                                     # Dashboard
├── lib/
│   ├── sources/                                     # 43 adapters: fetch -> RawOpportunity[]
│   ├── scoring/job-scorer.ts                        # Pure scoring function (config -> score)
│   ├── config/
│   │   ├── default-profile.ts                       # Shipped defaults
│   │   ├── loader.ts                                # DB row -> ScoringConfig + ApplicantProfile
│   │   └── types.ts
│   ├── cv/
│   │   ├── keyword-extractor.ts                     # Regex + dictionary JD analyzer
│   │   ├── cv-generator.ts                          # pdf-lib renderer + tailorCV()
│   │   └── loader.ts                                # DB -> CVSourceData
│   ├── ai/
│   │   ├── groq.ts                                  # Groq client wrapper
│   │   ├── prompts.ts                               # Cover letter / bullet selection / JD keyword prompts
│   │   └── cover-letter.ts                          # generateCoverLetter(opportunityId)
│   ├── ats/
│   │   ├── greenhouse.ts, lever.ts, ashby.ts, generic.ts
│   │   ├── browser.ts                               # Playwright launcher
│   │   ├── applicant-loader.ts                      # DB -> ApplicationData
│   │   ├── index.ts                                 # Orchestrator: detect handler + resolve apply URL
│   │   └── auto-applier.ts                          # Top-level: load + render CV + cover + apply + persist
│   ├── db.ts                                        # Prisma singleton + retry
│   └── dedup.ts                                     # Normalised title+company hash
└── scripts/
    ├── discover.ts                                  # CLI = same code path as /api/discover
    └── seed-profile.ts                              # Idempotent default profile + sample data
```

The scoring engine is a pure function. The CV renderer is a pure function. The cover letter generator is one Groq call. The ATS handlers are platform-specific form fillers behind a common interface. No global mutable state outside the Prisma client.

## Configuration reference

All scoring inputs live in the `UserProfile` table. Set them via Prisma Studio.

| Field | Effect on scoring |
|---|---|
| `coreSkills` | +3 weight per match in title/description/techStack |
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

Register in `src/lib/sources/index.ts` under `jobSources` or `freelanceSources`. The discover cycle picks it up automatically.

## Status

**v0.1 (current)**

- [x] Job + freelance aggregation across 43 sources
- [x] Pure-function scoring engine, user-configurable
- [x] JD keyword extractor + CV tailoring
- [x] Tailored CV PDF download per opportunity
- [x] AI cover letter generator (Groq Llama 3.3 70B)
- [x] ATS auto-apply (Greenhouse / Lever / Ashby / generic) with safety default of fill-but-don't-submit

**v0.2 (next)**

- [ ] Settings edit UI (read-only viewer in v0.1, edit via Prisma Studio for now)
- [ ] Live scoring preview (change a skill weight, watch top jobs re-rank)
- [ ] CV upload + PDF parser (auto-populate UserCVData from existing CV)
- [ ] LLM-driven JD keyword extraction (current path is regex + dictionary only)

**v0.3**

- [ ] Chrome extension for in-browser ATS form-fill on supported boards
- [ ] Interview prep generator with STAR story matching
- [ ] Multi-user / NextAuth so multiple people can share a deployment

## Security & threat model

See [SECURITY.md](SECURITY.md). Short version: JobEngine is built for self-hosted single-user deployments. API routes have no auth in v0.1 — keep your instance behind a reverse proxy if you expose it publicly.

## License

MIT