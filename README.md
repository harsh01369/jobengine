# JobEngine

Open-source job search OS. Aggregates 43 job and freelance boards into one feed, scores every listing against your profile, generates a tailored CV per role, drafts a cover letter, and auto-fills the application form on supported ATS platforms.

Self-hosted. SQLite by default, zero infrastructure to set up. No login wall. No tracking.

![Dashboard](public/screenshot-dashboard.png)

## Why

Every job board has 5% of the listings you actually want. The other 95% is filler. JobEngine pulls from all of them at once, applies your skills/salary/region filters, ranks what survives, and then helps you actually apply.

## What ships in v0.1

- **43 sources** (39 jobs + 4 freelance) — Remotive, RemoteOK, WeWorkRemotely, Himalayas, Wellfound, YC jobs, Greenhouse/Ashby ATS boards across ~70 companies, Hacker News Who-is-Hiring, JSearch, Adzuna, Reed, Jooble, plus 30 more. One adapter (Lever) is currently returning 0 results — see `src/lib/sources/lever-boards.ts` for what's been checked.
- **Configurable scoring engine** — weights skill match (30%), title match (20%), level fit (15%), remote signal (15%), AI bonus (10%), freshness (10%), plus penalties for wrong-stack JDs and senior-only postings
- **JD keyword extractor** — regex + dictionary covering 80+ tech terms, identifies which listed skills the user has and which they're missing
- **A real settings UI** — edit profile, targets, skills, dealbreakers, and projects without ever opening Prisma Studio
- **CV import** — upload an existing PDF resume, AI drafts your profile and CV data from it, review before anything is saved (falls back to copyable raw text if the AI step can't run)
- **Tailored CV generator** — pdf-lib renders a single-page ATS-friendly PDF, reorders experience bullets and projects by JD keyword overlap so the relevant work appears first
- **AI cover letter** — Groq Llama 3.3 70B drafts a 150-200 word letter that references 1-2 of the user's actual projects, picked by domain + tech-stack match against the JD
- **ATS auto-apply** — Playwright handlers for Greenhouse, Lever, Ashby, plus a generic fallback. Defaults to fill-but-don't-submit so the user reviews before sending. Live-tested against real postings: works well on Greenhouse's direct `boards.greenhouse.io` format and reasonably on Ashby; doesn't yet follow a Greenhouse form embedded in an iframe on a company's own careers domain (common — roughly 70% of discovered Greenhouse postings use this style). Known gaps are documented in `src/lib/ats/*.ts`, not hidden.
- **SQLite by default** — zero infrastructure, optional Postgres if you want it. Prisma ORM, dedupe by normalised title+company hash across sources, a full application pipeline status (see `prisma/schema.prisma` for the exact states)

## Quickstart

Requires Node 20+ and npm. No Docker, no external database — SQLite ships by default.

```bash
git clone <YOUR_FORK_URL>
cd jobengine
cp .env.example .env

# Get a free GROQ_API_KEY from https://console.groq.com (needed for cover letters and CV import)
# Edit .env and paste it into GROQ_API_KEY=

npm install
npx playwright install chromium    # ATS handlers need a real browser, ~200 MB one-time download

npm run db:push                    # create the SQLite database (dev.db) and tables
npm run seed:profile               # bootstrap a starter UserProfile + sample project + CV stub
npm run discover                   # fetch first batch of jobs from all 43 sources (20-30s, sources run in parallel)

npm run dev                        # open http://localhost:3000
```

Prefer Postgres? Change `provider = "sqlite"` to `provider = "postgresql"` in `prisma/schema.prisma`, point `DATABASE_URL` in `.env` at your Postgres 14+ instance (Neon, Supabase, Railway, or self-hosted), then run `npm run db:push`. `docker-compose.yml` in the repo root spins up a local Postgres (`docker compose up -d`) if you'd rather not sign up for a hosted one.

Open `http://localhost:3000/onboarding` to replace the seed placeholders with your real data — a five-step wizard for profile, skills, targets, a project, and your CV. You can also edit any of it directly from **Settings** (`/settings`) at any time; every field there has a proper edit UI, and importing an existing resume from Settings > CV > Import is the fastest way to fill most of it in one pass. The scoring engine reads your profile on every discover run; the CV and cover letter pipelines read your projects and CV data on every apply. JobEngine also blocks auto-apply and cover-letter generation until the seed placeholders are actually replaced, so you can't accidentally send "First Last <user@example.com>" to a real company.

## How the apply flow works

Once you have opportunities in your dashboard:

![Opportunities](public/screenshot-opportunities.png)

1. Click the **CV icon** on any opportunity row — downloads a PDF with your experience bullets reordered by JD keyword overlap
2. Click the **cover letter icon** — Groq picks the 2 most relevant projects from your profile, drafts a letter using the keywords surfaced from the JD
3. Click the **lock icon** to arm auto-submit if you want the handler to actually submit the form once filled, instead of stopping for you to review and click submit yourself — it stays disarmed (fill-only) by default
4. Click the **send icon** — Playwright opens the ATS form (Greenhouse / Ashby / generic), uploads the tailored CV, pastes the cover letter, fills work-auth + sponsorship + start-date questions, then either stops for your review or submits, depending on step 3

Default fill-only behavior is intentional — first-time users should verify form fills correctly before letting it submit hands-off.

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── discover/route.ts                        # POST: fetch + score + upsert (delegates to lib/discovery.ts)
│   │   ├── opportunities/route.ts                   # GET: filtered listing
│   │   ├── cv/download/[opportunityId]/route.ts     # GET: tailored CV PDF
│   │   ├── ai/cover-letter/[opportunityId]/route.ts # POST: Groq cover letter
│   │   └── application/auto-apply/[opportunityId]/route.ts  # POST: full apply flow
│   ├── (app)/                                        # Route group: everything with the sidebar/topbar chrome
│   │   ├── layout.tsx                                # Sidebar + topbar, wraps everything below
│   │   ├── opportunities/page.tsx                    # Browse + apply UI (real data table)
│   │   ├── applications/page.tsx                     # Track sent applications
│   │   ├── settings/                                 # Edit UI: profile, targets, skills,
│   │   │   │                                          # dealbreakers, projects, CV data + import
│   │   │   └── _components/, cv/, projects/, ...
│   │   ├── sidebar.tsx, topbar.tsx                   # App chrome
│   │   └── page.tsx                                  # Dashboard
│   ├── onboarding/                                   # First-run wizard, outside (app) so it renders
│   │   │                                              # full-screen with no sidebar/topbar
│   │   └── profile/, skills/, targets/, project/, cv/, done/
│   └── layout.tsx                                    # True root: <html>/<body> + fonts only
├── components/ui/                                    # Shared primitives: Card, Button, Badge,
│                                                       # ScoreBadge, Table, Logo
├── lib/
│   ├── sources/                                      # 43 adapters: fetch -> RawOpportunity[]
│   ├── discovery.ts                                  # Shared orchestration: fetch -> score -> dedupe -> upsert
│   ├── scoring/job-scorer.ts                         # Pure scoring function (config -> score)
│   ├── config/
│   │   ├── default-profile.ts                        # Shipped defaults
│   │   ├── loader.ts                                 # DB row -> ScoringConfig + ApplicantProfile
│   │   ├── readiness.ts                               # Blocks auto-apply/cover-letters on placeholder data
│   │   └── types.ts
│   ├── cv/
│   │   ├── keyword-extractor.ts                      # Regex + dictionary JD analyzer
│   │   ├── cv-generator.ts                           # pdf-lib renderer + tailorCV()
│   │   ├── loader.ts                                 # DB -> CVSourceData
│   │   ├── extract.ts                                # PDF/text -> structured CV draft (unpdf + Groq)
│   │   └── import-actions.ts                         # Server actions behind Settings > CV > Import
│   ├── settings/
│   │   ├── actions.ts                                # Server actions behind every Settings page
│   │   └── shared.ts                                 # Shared field helpers + zod schemas
│   ├── ai/
│   │   ├── groq.ts                                   # Groq client wrapper
│   │   ├── prompts.ts                                # Cover letter / bullet selection / JD keyword prompts
│   │   └── cover-letter.ts                           # generateCoverLetter(opportunityId)
│   ├── ats/
│   │   ├── greenhouse.ts, lever.ts, ashby.ts, generic.ts
│   │   ├── browser.ts                                # Playwright launcher
│   │   ├── applicant-loader.ts                       # DB -> ApplicationData
│   │   ├── index.ts                                  # Orchestrator: validate URL, detect handler, resolve apply URL
│   │   └── auto-applier.ts                           # Top-level: load + render CV + cover + apply + persist
│   ├── db.ts                                         # Prisma singleton + retry
│   └── dedup.ts                                      # Normalised title+company hash
└── scripts/
    ├── discover.ts                                   # CLI, same orchestration as /api/discover
    └── seed-profile.ts                               # Idempotent default profile + sample data
```

The scoring engine is a pure function. The CV renderer is a pure function. The cover letter generator is one Groq call. The ATS handlers are platform-specific form fillers behind a common interface. No global mutable state outside the Prisma client.

## Configuration reference

All scoring inputs live in the `UserProfile` table. Set them from **Settings** in the app (`/settings`) — every field below has a form. Prisma Studio (`npm run db:studio`) still works if you want to edit rows directly.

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

Implement the `SourceAdapter` interface. External data is never trusted to actually match its declared shape — always fall back on missing fields instead of passing `undefined` through, since a required-but-missing field (e.g. company name) will crash the discovery pipeline's dedup step for every job behind it, not just the bad one:

```ts
// src/lib/sources/my-board.ts
import { RawOpportunity, SourceAdapter, extractTechStack } from "./types";

interface MyBoardJob {
  id: string;
  title?: string;
  company?: string;
  url: string;
  description?: string;
  location?: string;
  posted_at?: string;
}

export const myBoard: SourceAdapter = {
  name: "my-board",
  async fetch(): Promise<RawOpportunity[]> {
    const res = await fetch("https://api.example.com/jobs");
    const data = (await res.json()) as MyBoardJob[];
    return data.map((job) => ({
      source: "my-board",
      externalId: job.id,
      title: job.title || "Untitled role",
      company: job.company || "Unknown",
      url: job.url,
      description: job.description ?? "",
      location: job.location,
      techStack: extractTechStack(job.description ?? ""),
      postedAt: job.posted_at ? new Date(job.posted_at) : undefined,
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
- [x] ATS auto-apply (Greenhouse / Ashby / generic) with safety default of fill-but-don't-submit — Lever adapter exists but is currently returning 0 results, see `src/lib/sources/lever-boards.ts`
- [x] Settings edit UI for profile, targets, skills, dealbreakers, and projects
- [x] CV upload + PDF text extraction, with AI drafting and a manual-fallback review screen
- [x] Onboarding wizard (`/onboarding`) for first-run setup, surfaced via a dashboard banner
- [x] GitHub CI (typecheck + lint + build on every push/PR), CodeQL, Dependabot

**v0.2 (next)**

- [ ] Live scoring preview (change a skill weight, watch top jobs re-rank)
- [ ] LLM-driven JD keyword extraction (current path is regex + dictionary only)
- [ ] Greenhouse handler following iframe-embedded forms on a company's own careers domain (~70% of discovered Greenhouse postings, see `src/lib/ats/greenhouse.ts`)

**v0.3**

- [ ] Chrome extension for in-browser ATS form-fill on supported boards
- [ ] Interview prep generator with STAR story matching
- [ ] Multi-user / NextAuth so multiple people can share a deployment

## Security & threat model

See [SECURITY.md](SECURITY.md). Short version: JobEngine is built for self-hosted single-user deployments. API routes have no auth in v0.1 — keep your instance behind a reverse proxy if you expose it publicly.

## License

MIT
