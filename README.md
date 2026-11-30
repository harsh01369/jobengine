# JobEngine

[![CI](https://github.com/harsh01369/jobengine/actions/workflows/ci.yml/badge.svg)](https://github.com/harsh01369/jobengine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-20%2B-brightgreen)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)

An open-source job search OS you run on your own machine. It pulls listings from 43 job and freelance sources into one feed, scores every listing against a profile you define, generates a tailored CV per role, drafts a cover letter, and can fill in the application form on supported ATS platforms.

Self-hosted. SQLite by default: no external database to provision, no Docker required. No login wall, no account. JobEngine itself adds zero tracking or analytics of its own; the only telemetry in the stack is Next.js's own anonymous CLI telemetry, which this repo disables by default (`NEXT_TELEMETRY_DISABLED=1` is set in every `next` script in `package.json`) rather than just mentioning it.

![Dashboard](public/screenshot-dashboard.png)

## Table of contents

- [Why this exists](#why-this-exists)
- [What it does](#what-it-does)
- [How data moves through the system](#how-data-moves-through-the-system)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [First run: the onboarding wizard](#first-run-the-onboarding-wizard)
- [The apply flow](#the-apply-flow)
- [Scoring configuration reference](#scoring-configuration-reference)
- [Working with this repo](#working-with-this-repo)
- [Status](#status)
- [Known limitations](#known-limitations)
- [Security & threat model](#security--threat-model)
- [Contributing](#contributing)
- [License](#license)

## Why this exists

Any single job board shows a small slice of what's actually out there, and most of that slice doesn't match what you're looking for. JobEngine's job is to pull from everywhere at once, apply your own filters (skills, salary, region, seniority, dealbreakers), rank what survives, and then shorten the distance between "found a good listing" and "application sent."

## What it does

- **43 sources in one feed**: 39 job boards plus 4 freelance/lead boards: Remotive, RemoteOK, WeWorkRemotely, Himalayas, Wellfound, YC Jobs, Hacker News Who's Hiring, JSearch, Adzuna, Reed, Jooble, Greenhouse and Ashby boards across roughly 70 companies, and 30 more. On a fresh clone with no optional API keys configured, 25 of the 43 return listings on a given run: 5 require a free key you add yourself (Adzuna, JSearch, Reed, Jooble, Findwork), and the other 18 have each been individually diagnosed against the live source rather than assumed working or broken (see [Known limitations](#known-limitations) for exactly what's confirmed dead versus still fixable). `npm run discover` prints exactly which sources returned nothing on every run, so this is never hidden behind an unqualified "43 sources" claim.
- **Configurable scoring engine**: a pure function that weighs skill match, title match, seniority fit, remote signal, an AI/LLM-experience bonus, and freshness, with penalties for wrong-stack listings and senior-only postings. See the [full table](#scoring-configuration-reference).
- **JD keyword extraction**: a regex + dictionary pass over every job description that surfaces which of your skills it mentions and which ones it's missing.
- **A real settings UI**: profile, target titles/regions, skills, dealbreakers, and portfolio projects are all editable from in-app forms. Nothing requires opening Prisma Studio.
- **CV import**: upload an existing PDF resume and an LLM drafts your profile and CV data from it. You review and edit before anything is saved. If the AI step can't run (no API key, or the call fails), it falls back to showing you the raw extracted text to copy from instead of silently doing nothing.
- **Tailored CV generation**: a PDF renderer (pdf-lib) builds a single-page, ATS-safe CV per opportunity, reordering your experience bullets and projects so the ones matching that job's keywords appear first.
- **AI cover letters**: an LLM call drafts a short letter that references one or two of your actual projects, chosen by matching project domain and tech stack against the job description. Fixed rules and a second LLM call then drop sentences that your profile and the job description do not support. Read it before you send it: a check can miss things.
- **ATS auto-apply**: Playwright-driven handlers for Greenhouse, Lever, Ashby, and a generic fallback for unrecognized forms. Defaults to fill-but-don't-submit: the form gets filled and a human reviews it before anything is sent. Live-tested against real postings; what works and what doesn't is documented in the handler files themselves, not glossed over.
- **SQLite by default, Postgres if you want it**: Prisma ORM, real cross-source deduplication by normalized title+company hash, and a full application-status pipeline (`prisma/schema.prisma` has the exact states).

## How data moves through the system

```
                        ┌────────────────────────────────────────┐
                        │   43 source adapters (src/lib/sources)  │
                        │   Remotive · RemoteOK · Greenhouse ·    │
                        │   Ashby · HN · Adzuna · Reed · ... 37   │
                        │   more, each: fetch() -> RawOpportunity[]│
                        └───────────────────┬──────────────────┘
                                             │ Promise.allSettled
                                             │ (one slow/broken source
                                             │  never blocks the rest)
                                             ▼
                        ┌────────────────────────────────────────┐
                        │     runDiscovery()  (src/lib/discovery.ts) │
                        │   1. score every raw listing             │
                        │      against your UserProfile            │
                        │   2. hash title+company, skip exact      │
                        │      cross-source duplicates             │
                        │   3. upsert survivors into SQLite         │
                        └───────────────────┬──────────────────┘
                                             │
                     ┌───────────────────────┼───────────────────────┐
                     ▼                       ▼                       ▼
            ┌─────────────────┐    ┌──────────────────┐   ┌──────────────────┐
            │   Dashboard /    │    │  CV generator     │   │  Cover letter /   │
            │   Opportunities  │    │  (pdf-lib, pure    │   │  ATS auto-apply    │
            │   (browse, sort, │    │  function, JD-     │   │  (Groq + Playwright│
            │   filter)        │    │  aware reordering) │   │  handler per ATS)  │
            └─────────────────┘    └──────────────────┘   └──────────────────┘
```

Two entry points trigger the discover cycle, and both call the same `runDiscovery()` function so there's only one place this logic can drift: the `/api/discover` route (used by the in-app "refresh" action) and `npm run discover` (the CLI, useful for a cron job or a manual re-pull).

## Repository layout

```
src/
├── app/
│   ├── api/
│   │   ├── discover/route.ts                        # POST: fetch + score + upsert (delegates to lib/discovery.ts)
│   │   ├── opportunities/route.ts                   # GET: filtered listing
│   │   ├── cv/download/[opportunityId]/route.ts     # GET: tailored CV PDF
│   │   ├── ai/cover-letter/[opportunityId]/route.ts # POST: AI cover letter
│   │   └── application/auto-apply/[opportunityId]/route.ts  # POST: full apply flow
│   ├── (app)/                                        # Route group: everything with sidebar/topbar chrome
│   │   ├── layout.tsx                                # Sidebar + topbar, wraps everything below
│   │   ├── page.tsx                                  # Dashboard
│   │   ├── opportunities/page.tsx                    # Browse + apply UI
│   │   ├── applications/page.tsx                     # Track sent applications
│   │   ├── settings/                                 # Edit UI: profile, targets, skills,
│   │   │                                              # dealbreakers, projects, CV data + import
│   │   └── sidebar.tsx, topbar.tsx                   # App chrome
│   ├── onboarding/                                   # First-run wizard, outside (app) so it
│   │   │                                              # renders full-screen with no sidebar/topbar
│   │   └── profile/, skills/, targets/, project/, cv/, done/
│   └── layout.tsx                                    # True root: <html>/<body> + fonts only
├── components/ui/                                    # Shared primitives: Card, Button, Badge,
│                                                       # ScoreBadge, Table, Logo
├── lib/
│   ├── sources/                                      # 43 adapters: fetch() -> RawOpportunity[]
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
│   │   ├── extract.ts                                # PDF/text -> structured CV draft (unpdf + AI)
│   │   └── import-actions.ts                         # Server actions behind Settings > CV > Import
│   ├── settings/
│   │   ├── actions.ts                                # Server actions behind every Settings page
│   │   └── shared.ts                                 # Shared field helpers + zod schemas
│   ├── ai/
│   │   ├── groq.ts                                   # Groq client wrapper
│   │   ├── prompts.ts                                # Cover letter / bullet selection / JD keyword prompts
│   │   └── cover-letter.ts                           # generateCoverLetter(opportunityId)
│   ├── ats/
│   │   ├── greenhouse.ts, lever.ts, ashby.ts, generic.ts  # Platform-specific handlers
│   │   ├── browser.ts                                # Playwright launcher
│   │   ├── applicant-loader.ts                       # DB -> ApplicationData
│   │   ├── index.ts                                  # Orchestrator: validate URL, detect handler, resolve apply URL
│   │   └── auto-applier.ts                           # Top-level: load + render CV + cover + apply + persist
│   ├── db.ts                                         # Prisma singleton + retry
│   └── dedup.ts                                       # Normalized title+company hash
└── scripts/
    ├── discover.ts                                   # CLI, same orchestration as /api/discover
    └── seed-profile.ts                                # Idempotent default profile + sample data
```

The scoring engine is a pure function. The CV renderer is a pure function. The cover letter generator is two LLM calls, one to write and one to check, with a rule based filter between them. The ATS handlers are platform-specific form fillers behind one shared interface (`ATSHandler`). There's no global mutable state outside the Prisma client.

## Getting started

Requires **Node 20+** and npm. No Docker, no external database. SQLite ships by default.

```bash
git clone https://github.com/harsh01369/jobengine.git
cd jobengine
cp .env.example .env
```

Open `.env` and set `GROQ_API_KEY`. It's free to get at [console.groq.com](https://console.groq.com) and is only required for the two AI features (cover letters and CV import drafting). Everything else works without it.

```bash
npm install
npx playwright install chromium    # ATS handlers need a real browser, ~200 MB one-time download

npm run db:push                    # create the SQLite database (dev.db) and tables
npm run seed:profile               # bootstrap a starter UserProfile + sample project + CV stub
npm run discover                   # pull the first batch of listings from all 43 sources

npm run dev                        # open http://localhost:3000
```

Prefer Postgres? Change `provider = "sqlite"` to `provider = "postgresql"` in `prisma/schema.prisma`, point `DATABASE_URL` in `.env` at your Postgres 14+ instance (Neon, Supabase, Railway, or self-hosted), then run `npm run db:push`. `docker-compose.yml` in the repo root spins up a local Postgres (`docker compose up -d`) if you'd rather not sign up for a hosted one.

## First run: the onboarding wizard

`npm run seed:profile` bootstraps your database with placeholder data ("First Last," a sample project, a CV stub) so the app has something to render immediately. It's not meant to be used as-is.

Open `http://localhost:3000/onboarding` and the five-step wizard (profile, skills, targets, a project, your CV) walks you through replacing it with your own data. You can also edit any of it later from **Settings** (`/settings`): every field has a proper form there, and importing an existing resume from **Settings → CV → Import** is the fastest way to fill most of it in one pass.

JobEngine checks for placeholder data (`src/lib/config/readiness.ts`) and blocks auto-apply and cover-letter generation until it's gone, specifically so you can't accidentally send "First Last <user@example.com>" to a real company.

## The apply flow

![Opportunities](public/screenshot-opportunities.png)

```
   Opportunities list
          │
          │  click the CV icon
          ▼
   tailorCV(opportunity) ──► single-page PDF, your bullets
                              reordered by JD keyword overlap
          │
          │  click the cover letter icon
          ▼
   generateCoverLetter(opportunity) ──► LLM picks 1-2 of your
                                         projects, drafts a letter
          │
          │  click the lock icon to arm autoSubmit (optional,
          │  stays OFF by default)
          ▼
   click the send icon
          │
          ▼
   applyToOpportunity(url, data)
          │
          ├─► detect ATS platform (Greenhouse / Lever / Ashby / generic)
          ├─► Playwright opens the real application form
          ├─► uploads the tailored CV, pastes the cover letter
          ├─► fills work-auth / sponsorship / start-date questions
          │
          └─► autoSubmit OFF (default): stops here, you review and
              click submit yourself
              autoSubmit ON: clicks submit automatically
```

Fill-only is the default on purpose. Verify the form actually filled in correctly on your first few applications before arming autoSubmit on anything you care about.

## Scoring configuration reference

All scoring inputs live on the `UserProfile` table. Set them from **Settings** in the app (`/settings`): every field below has a form. Prisma Studio (`npm run db:studio`) still works if you want to edit rows directly.

| Field | Effect on scoring |
|---|---|
| `coreSkills` | +3 weight per match in title/description/techStack |
| `strongSkills` | +2 weight per match |
| `bonusSkills` | +1 weight per match |
| `avoidSkills` | -0.3 if in title, -0.15 in first 200 chars, -0.03 elsewhere |
| `aiSkills` | Up to +10% bonus when the JD mentions 3+ AI/LLM terms |
| `targetTitles` | Full match → 1.0 title score; mention in body → 0.5 |
| `rejectLevels` | Hard reject if in title (Principal, Staff, Director, etc.) |
| `softRejectLevels` | Hard reject unless 2+ startup signals are present |
| `rejectExperience` | Hard reject if "6+ years" / "8+ years" appears |
| `dealbreakers` | Hard reject (on-site only, security clearance, unpaid) |
| `excludedRegions` | Hard reject if the region name appears anywhere |
| `blacklistedCompanies` | Hard reject (known resume-harvest spam) |
| `startupSignals` | 2+ matches softens the senior-level penalty, up to +8% bonus |

## Working with this repo

### Before opening a PR

```bash
npm run typecheck   # tsc --noEmit
npm run lint         # next lint
npm run build        # production build
```

All three run in CI on every push and PR (`.github/workflows/ci.yml`). CodeQL runs separately for security scanning, and Dependabot opens weekly PRs for dependency updates. Both are already configured, not aspirational.

### Adding a new source

Implement the `SourceAdapter` interface (`src/lib/sources/types.ts`). External data is never trusted to actually match its declared shape: always fall back on missing fields instead of passing `undefined` through. A required-but-missing field (company name, for instance) crashes the dedup step for every listing behind it in the batch, not just the one bad record.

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

Register it in `src/lib/sources/index.ts` under `jobSources` or `freelanceSources`. The discover cycle picks it up automatically, no other wiring needed.

### Adding a new ATS handler

Implement the `ATSHandler` interface (`src/lib/ats/types.ts`):

```ts
export interface ATSHandler {
  name: string;
  detect(url: string, page: Page): Promise<boolean>;
  fill(page: Page, data: ApplicationData): Promise<ATSResult>;
}
```

`detect()` gets a shot at every URL in the order handlers are registered in `src/lib/ats/index.ts` (`HANDLERS` array), put a narrow, specific check there (a domain match, a DOM fingerprint) so you don't accidentally claim a form another handler should own. Look at `src/lib/ats/greenhouse.ts` for a complete, working example: it detects via domain, fills standard fields by label text, uploads the CV file, and returns a `blocked` status (not a guess) on custom questions it doesn't recognize rather than submitting wrong answers.

Register the new handler in the `HANDLERS` array in `src/lib/ats/index.ts`. If it doesn't match, the pipeline falls through to the next handler, and ultimately to `generic.ts`.

### Changing the database schema

Edit `prisma/schema.prisma`, then:

```bash
npm run db:generate   # regenerate the Prisma client types
npm run db:push        # apply the schema to your local dev.db
```

`npm run db:push` is fine for local development (it's what `dev.db` uses). A real migration history (`prisma migrate`) is a reasonable thing to add if you're running this in production for real. See [Known limitations](#known-limitations).

### Manually re-running discovery

```bash
npm run discover
```

Prints a summary: how many listings were inserted, how many were skipped (below your score threshold or hard-rejected), how many were cross-source duplicates, which sources errored, and which ran fine but returned zero listings (no key configured, upstream blocked the request, or nothing new posted). One source timing out or erroring never blocks the others (`Promise.allSettled` in `src/lib/discovery.ts`).

## Status

**v0.1 (current)**

- [x] Job + freelance aggregation across 43 sources
- [x] Pure-function scoring engine, user-configurable
- [x] JD keyword extractor + CV tailoring
- [x] Tailored CV PDF download per opportunity
- [x] AI cover letter generator
- [x] ATS auto-apply (Greenhouse / Ashby / generic) with a fill-but-don't-submit safety default
- [x] Settings edit UI for profile, targets, skills, dealbreakers, and projects
- [x] CV upload + PDF text extraction, with AI drafting and a manual-fallback review screen
- [x] Onboarding wizard (`/onboarding`) for first-run setup, surfaced via a dashboard banner
- [x] GitHub CI (typecheck + lint + build on every push/PR), CodeQL, Dependabot

**v0.2 (next)**

- [ ] Live scoring preview (change a skill weight, watch top listings re-rank)
- [ ] LLM-driven JD keyword extraction (current path is regex + dictionary only)
- [ ] Greenhouse handler following iframe-embedded forms on a company's own careers domain (see [Known limitations](#known-limitations))
- [ ] Real migration history (`prisma migrate`) instead of `db push` for anyone running this long-term

**v0.3**

- [ ] Browser extension for in-browser ATS form-fill on boards this repo doesn't have a server-side handler for
- [ ] Interview prep generator with STAR story matching
- [ ] Multi-user / auth, so a single deployment can serve more than one person

## Known limitations

These are documented in the code where they live, not just here. This list exists so you don't have to go find them first.

- **Several sources need a free API key you provide.** Adzuna, JSearch, Reed, Jooble, and Findwork all require their own key (see `.env.example`); without one they return zero results rather than erroring, which is correct behavior, not a bug, but worth knowing on a fresh clone.
- **The other 18 zero-result sources have each been individually diagnosed against the live source** (not assumed, not guessed — every one below was hit directly and the real response inspected), as of 2026-11-29:
  - **Confirmed dead or blocked on the source's own end, not fixable from our side**: Lever (`lever-boards.ts`, every known account 404s from `api.lever.co`), The Muse and its extended pagination pass (`the-muse.ts`, `startup-jobs.ts`, their public API now 404s entirely), DevITJobs (`remoteco.ts`, 302-redirects to a signup-walled "JobCopilot" product), Wellfound, HiringCafe, EuropeRemotely, and startup.jobs (`wellfound.ts`, `hiring-cafe.ts`, `europe-remotely.ts`, `startup-jobs-real.ts`, all return a Cloudflare/WAF bot-challenge or 403), CrunchBoard (`crunchboard.ts`, Cloudflare has banned the site's own hosting setup — down for everyone, not just us), Indie Hackers (`indie-hackers.ts`, HTTP 410 Gone), and both Reddit sources (`reddit-forhire.ts`, `reddit-slavelabour.ts`, Reddit's JSON search endpoint now requires authentication regardless of User-Agent, confirmed on both www. and old.reddit.com).
  - **Ambiguous, not assumed either way**: AI Jobs (`ai-jobs.ts`) — aijobs.net now serves an entirely different "foorilla" platform with no public job-listing endpoint found; worth another look rather than assumed dead.
- **Greenhouse handler doesn't follow iframe-embedded forms.** It works correctly against direct `boards.greenhouse.io` URLs, but a large share of discovered Greenhouse postings embed the form in an iframe on the company's own careers subdomain, which the handler doesn't currently follow. See `src/lib/ats/greenhouse.ts`.
- **Ashby handler misses some fields on non-standard markup.** Verified against a real posting: email and resume upload fill correctly, but name/phone/location fields didn't despite being present, likely a label-detection mismatch with that company's specific form structure. See `src/lib/ats/ashby.ts`.
- **No authentication on API routes.** This is built for self-hosted, single-user use. If you expose your instance beyond localhost, put it behind a reverse proxy with its own auth. See [SECURITY.md](SECURITY.md).
- **`db push`, not migrations.** Fine for local/single-user use; a production deployment serving real users long-term should move to `prisma migrate` for a real schema history.

## Security & threat model

See [SECURITY.md](SECURITY.md) for the full writeup. Short version: JobEngine is built for self-hosted, single-user deployments. There's no auth layer on the API routes in v0.1. If you deploy this somewhere reachable beyond your own machine, put it behind a reverse proxy that handles authentication.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, coding conventions, and how PRs are reviewed. Bug reports and feature requests go through GitHub Issues (templates provided).

## License

MIT. See [LICENSE](LICENSE).
