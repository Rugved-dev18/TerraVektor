# Contributing to TerraVektor

Thanks for your interest in contributing! TerraVektor is a satellite imagery
change-analysis platform built for the Smart India Hackathon 2026 (Problem
Statement 26227). This guide will get you from zero to a merged PR.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Project Layout](#project-layout)
- [Development Workflow](#development-workflow)
- [Coding Conventions](#coding-conventions)
- [Testing](#testing)
- [Reporting Bugs](#reporting-bugs)
- [Suggesting Features](#suggesting-features)
- [Pull Request Process](#pull-request-process)
- [Good First Issues](#good-first-issues)
- [Security](#security)

## Code of Conduct

Be respectful and constructive. Harassment of any kind will not be tolerated.
When in doubt, ask before making large architectural changes — open an issue
to discuss first.

## Getting Started

### Prerequisites

- **Node.js 20 or 22** (LTS recommended) and npm
- Internet access for live features (Copernicus CDSE catalogue, OpenStreetMap
  Nominatim). The app also has a demo mode for fully offline work.

### Setup

```bash
git clone https://github.com/Rugved-dev18/TerraVektor.git
cd TerraVektor
npm install
cp .env.example .env   # optional — every variable is optional
npm run dev            # serves API + frontend on http://localhost:3000
```

No database or build step is required for development — `npm run dev` starts
`tsx server.ts`, which mounts the Vite dev middleware and the Express API on a
single port.

### Useful scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (API + Vite middleware) on port 3000 |
| `npm run lint` | TypeScript typecheck for `src/` and `server.ts` |
| `npm run test:run` | Vitest suite (parser tests today) |
| `npm run build` | Production build (`tsc` + `vite build` + server typecheck) |
| `npm start` | Run the server (same as `dev`; use with `NODE_ENV=production` after `build`) |

## Project Layout

```
server.ts            # Express backend + API + frontend serving (~5k lines)
src/
  app/App.tsx        # App shell, routing, health check, demo-mode toggle
  pages/             # Top-level views (Dashboard, Sentinel2Search, ...)
  features/          # Feature modules: discovery/, investigation/,
                     # semantic-search/ (each with components + logic)
  components/        # Shared components (Sidebar, MapView, ...)
  services/api.ts    # Axios API client — the only place that calls /api/*
  types/             # Shared TypeScript types
docs/                # api.md, architecture.md, development.md,
                     # satellite-data.md, OPEN_SOURCE_AUDIT.md
```

Key architectural facts to know before contributing:

- **One backend file.** All API routes live in `server.ts`. When adding an
  endpoint, follow the existing handler style (`try/catch`, `res.status(400)`
  for validation errors, `detail`/`message` fields in error bodies).
- **Feature colocation.** New UI belongs in `src/features/<name>/` if it is
  domain-specific, `src/pages/` for top-level navigation, `src/components/`
  only for genuinely shared widgets.
- **All state is in-memory.** Scenes, reviews, and analyses reset on restart.
  Do not add persistence assumptions; if you need storage, discuss it first.
- **Honest data labeling matters.** This is a scientific tool — never label
  simulated/model-generated results as `real_*` or claim measurements that
  were not computed from pixels. See issues #7, #8, #23.

## Development Workflow

1. **Pick or open an issue first.** Comment on the issue you'd like to work
   on so we can avoid duplicate effort. For larger changes, open a
   "proposal" issue describing the approach before writing code.
2. **Fork and branch.** Use descriptive branch names:
   `fix/geojson-validation`, `feat/persistent-store`, etc.
3. **Keep PRs focused.** One logical change per PR. If you discover unrelated
   bugs, open issues for them instead of expanding scope.
4. **Run the checks** (below) before pushing.

## Coding Conventions

- **TypeScript strict mode** is on — `npm run lint` must pass with zero errors.
- Match the surrounding style: the codebase uses 2-space indentation, single
  quotes, and compact handlers. Don't reformat unrelated code.
- **Comments:** the codebase is sparse on comments — keep it that way, but a
  short comment is welcome where the *why* is non-obvious (e.g. CDSE OData
  quirks, spectral-index caveats).
- **No new dependencies without discussion.** Prefer what is already in
  `package.json`. If you must add one, justify it in the PR and pin a version
  published at least 7 days ago.
- **API changes:** keep backward compatibility where possible; document new
  endpoints in `docs/api.md` and the README API table.
- **Security:** never commit secrets. `.env` is gitignored — keep it that way.
  Validate all request input; do not interpolate unsanitized user data into
  HTML (`setHTML`, templates served as markup).

## Testing

- Tests use **Vitest** (`npm run test:run`). Parser tests live next to the
  code they test (`*.test.ts`); backend API tests are welcome — see issue #17
  for the recommended setup (the server currently auto-listens on import, so
  a small refactor may be needed first).
- For bug fixes, add a regression test where practical.
- Manual verification checklist for API work: run `npm run dev`, exercise the
  endpoint with `curl`, and confirm both the happy path and the error path.

## Reporting Bugs

Open a GitHub issue with:

- What you did, what you expected, what happened
- Steps to reproduce (curl commands or UI clicks)
- Relevant endpoint/page, request payloads, and response snippets
- `npm run dev` log output if relevant (redact tokens!)

Please search existing issues first — the audit backlog is tracked in
`docs/OPEN_SOURCE_AUDIT.md` and issues #7–#24.

## Suggesting Features

Open an issue describing the user problem and proposed approach. Features
should align with the project mission: semantic retrieval and multi-temporal
change analysis of satellite imagery. Large architectural proposals
(persistence layer, embedding pipeline, new data sources) deserve a design
discussion before implementation.

## Pull Request Process

1. Ensure `npm run lint`, `npm run test:run`, and `npm run build` all pass.
2. Update docs (`docs/api.md`, README) if you change public behavior.
3. Fill out the PR template: what changed, why, how you verified it.
4. A maintainer will review; expect requests for changes on first PRs —
   that's normal. Keep the discussion in the PR thread.

## Good First Issues

Look for issues labeled **`good first issue`** — they are scoped, verified,
and independent. Current examples include input-validation fixes (#12, #13),
the end-of-month date bug (#14), popup XSS escaping (#16), user-facing error
states (#19), and docs/hygiene cleanups (#20–#22).

## Security

Please do **not** open public issues for security vulnerabilities. Email the
maintainers or use GitHub's private vulnerability reporting if enabled. Never
commit API keys, tokens, or credentials — `.env.example` documents the
variable names only.

---

Questions? Open a `question`-labeled issue — we're happy to help.
