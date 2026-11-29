# Contributing

Thanks for considering a contribution to JobEngine.

## Before you start

For anything beyond a small fix (a typo, a one-line bug fix), open an issue first describing what you want to change and why. That avoids spending time on a PR that doesn't fit the project's direction.

## Setup

Follow the [Quickstart in the README](README.md#quickstart) to get a local instance running against SQLite — it's zero-infrastructure, so you should be running within a few minutes.

## Development workflow

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # next lint
npm run build       # production build
```

All three should pass before you open a PR. There's no automated test suite yet (see the v0.2 roadmap in the README) — if your change touches the scoring engine, a source adapter, or the ATS handlers, say in the PR description how you tested it manually.

## Adding a new job source

See [Adding a new source](README.md#adding-a-new-source) in the README. The short version: implement `SourceAdapter`, fall back on every field that could plausibly be missing from the external API/HTML (never pass `undefined` through to a field typed as a required string — this has caused real crashes in the discovery pipeline before), and register it in `src/lib/sources/index.ts`.

## Code style

- Plain, specific language in code, comments, and commit messages. No AI-marketing phrasing ("seamless", "elevate", "next-gen").
- No comments that just restate what the code does — only comments that explain a non-obvious *why*.
- Match the existing patterns in the file you're editing (component structure, error-handling shape, naming) before introducing a new one.

## Pull requests

- Keep PRs focused. A PR that fixes a bug and refactors unrelated code is harder to review and harder to revert if something's wrong.
- Describe what changed and why, not just what the diff shows.
- Link the issue it closes, if there is one.

## Reporting security issues

Do not open a public issue for a security vulnerability — see [SECURITY.md](SECURITY.md) for how to report one privately.
