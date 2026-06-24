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

## Threat model

JobEngine is designed to be **self-hosted, single-user**. There is no authentication on API routes by design — each deployment serves one operator who controls the host. If you expose your JobEngine instance to the public internet:

- All API routes become reachable
- `/api/discover` triggers paid third-party API calls (Adzuna, JSearch, Reed, etc.) against your account
- The Postgres database has no row-level security
- There is no rate limiting

Mitigations for public exposure:
- Put the app behind a reverse proxy with basic auth
- Restrict outbound network egress to known job-board domains
- Add a rate limit at the proxy layer
- Or wait for v0.2 which adds auth + multi-tenant isolation