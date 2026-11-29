# Changelog

All notable changes to this project are documented here. Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [0.1.0] — 2026-11-29

Initial public release.

### Added
- 43 source adapters (39 job + 4 freelance), fetched in parallel with per-source timeouts
- Pure-function scoring engine driven by a configurable `UserProfile`
- JD keyword extractor (regex + dictionary, 80+ tech terms)
- Tailored CV PDF generator (pdf-lib), reorders bullets by JD keyword overlap
- AI cover letter generator (Groq Llama 3.3 70B)
- ATS auto-apply handlers for Greenhouse, Lever, Ashby, and a generic fallback, with a safety default of fill-but-don't-submit
- Settings UI for profile, targets, skills, dealbreakers, and projects
- CV import: PDF upload, AI-drafted profile/CV data, review-before-save, with a raw-text fallback if AI extraction can't run
- Placeholder-data guard blocking auto-apply and cover-letter generation until seed defaults are replaced
- SQLite by default (zero infrastructure), optional Postgres via a one-line schema change
- Cross-source deduplication by normalized title+company hash

### Fixed
- Several source adapters could crash the entire discovery run on a single malformed external record (a missing company or title field with no fallback); all 45 adapter files were audited and fixed, and the discovery loop's error handling now contains a bad record to a skip instead of losing the rest of the batch
- ATS auto-apply now validates that an opportunity's URL is `http(s)` before navigating to it, since that URL comes from scraped external data
- Opportunities/Applications tables could clip long company or source names mid-word instead of truncating cleanly
- An HTML-entity decoding gap let `&amp;` and similar leak into job titles from RSS-sourced listings

### Security
- Patched a high-severity `prisma` → `deepmerge-ts`/`effect` vulnerability chain via a scoped `overrides` pin (see [SECURITY.md](SECURITY.md))
- Removed `cheerio` and `rss-parser`, both unused dependencies
