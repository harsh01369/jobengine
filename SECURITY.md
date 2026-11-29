# Security

## Reporting a vulnerability

Email security findings to the maintainer rather than opening a public issue. Reports get a response within 72 hours.

## Known advisories

### postcss < 8.5.10 — CVE GHSA-qx2v-qp2m-jg93 (XSS in CSS stringify)

`npm audit` reports two moderate findings from `next` bundling an older `postcss` internally:

```
postcss <8.5.10  (XSS via unescaped </style> in CSS Stringify Output)
└── bundled inside next/node_modules/postcss
```

**Not exploitable in JobEngine.** The vulnerability requires server-side parsing and stringification of untrusted CSS. JobEngine's CSS pipeline runs at build time against static Tailwind classes only. No untrusted CSS reaches `postcss.stringify()` at any point.

The top-level `postcss` dependency is pinned to `^8.5.10` (patched). The bundled copy inside Next.js cannot be overridden via npm overrides because Next ships it via webpack bundling rather than declared dependency. This will resolve when Next.js publishes a release that bumps its internal postcss.

If you find any case where JobEngine does parse user-supplied CSS at runtime, that's a real bug — please report it.

### prisma → @prisma/config → deepmerge-ts / effect (high severity, fixed)

`npm audit` flagged a high-severity chain through Prisma's CLI config loader: `deepmerge-ts` (stack exhaustion merging recursive object graphs) and `effect` (ReDoS in `Schema.TemplateLiteral`). The advisory's own suggested fix is a Prisma major version bump (6.x → 7/8), too large a change to make without dedicated testing across the whole app.

Verified that `@prisma/config`'s use of these two packages is CLI-tooling only (`prisma generate`, `db push`, `studio`), not something the runtime `@prisma/client` query path touches. Pinned both to their patched versions via `package.json` `overrides` (`deepmerge-ts@^8.0.2`, `effect@^3.22.1`) and confirmed `prisma generate` and `db push` both still work correctly against the pinned versions.

### canvas (optional dependency of `unpdf`) — not installed

`unpdf` (used for CV PDF text extraction in Settings > CV > Import) lists `canvas` as an **optional** dependency, used only by its page-rendering API, which JobEngine never calls — only `extractText`. `canvas` pulls in `@mapbox/node-pre-gyp` → `tar`, which carries several high/critical CVEs (arbitrary file write via crafted archives).

`package.json` pins `canvas` to a nonexistent version via `overrides` so npm skips it entirely on install (optional dependencies are allowed to fail without breaking the install). Confirmed after a clean install: `canvas`, `@mapbox/node-pre-gyp`, and the vulnerable `tar` chain are absent from `node_modules`, and `extractText` still works correctly without them.

## Fixed issues

- **ATS auto-apply navigated to untrusted URLs with no scheme check.** `Opportunity.url` comes from scraped external sources (job boards, aggregators), not a trusted input — one bad or compromised source could in principle hand it a `file://` path or an internal address. `applyToOpportunity` now rejects anything that isn't `http:` or `https:` before Playwright ever navigates there.

## Threat model

JobEngine is designed to be **self-hosted, single-user**. There is no authentication on API routes by design — each deployment serves one operator who controls the host. If you expose your JobEngine instance to the public internet:

- All API routes become reachable
- `/api/discover` triggers paid third-party API calls (Adzuna, JSearch, Reed, etc.) against your account
- The SQLite database file (or Postgres, if you opt into it) has no row-level security — anything with filesystem/DB access can read every table
- There is no rate limiting

Mitigations for public exposure:
- Put the app behind a reverse proxy with basic auth
- Restrict outbound network egress to known job-board domains
- Add a rate limit at the proxy layer
- Or wait for v0.2 which adds auth + multi-tenant isolation