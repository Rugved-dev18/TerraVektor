# TerraVektor — Open-Source Codebase Audit

**Date:** 2026-12-27 · **Audited commit:** `8868172` (main) · **Auditor:** automated senior-engineer review (Devin) + manual verification

This document summarizes a full audit of the repository and the GitHub issues created from verified findings. Issues #7–#24 on [Rugved-dev18/TerraVektor](https://github.com/Rugved-dev18/TerraVektor) were opened as a result; no application code was modified.

---

## 1. Scope & method

- **Files inspected:** ~60 source/config/doc files — all of `server.ts` (4,952 lines), all 39 files under `src/` (~13,600 LOC), `package.json`, all `tsconfig*`, `vite/vitest/tailwind/postcss` configs, `Dockerfile`, `.env.example`, `.gitignore`, `LICENSE`, `metadata.json`, all four `docs/*.md`, `nashik-test.json`, git history (54+ commits).
- **Runtime verification:** clean `npm install`, `npm run lint`, `npm run test:run` (25/25 pass), `npm run build`, `npm run dev` and `NODE_ENV=production npm start`, plus live calls to `/api/health`, `/api/scenes`, `/api/location/resolve`, `/api/sentinel2/search` (real CDSE products returned), `/api/semantic-retrieval`, `/api/change/analyze-sentinel2`, `/api/change/candidates`, demo mode, and an injection probe against `geojson_polygon`.
- **Subagent sweeps:** three parallel read-only audits (backend, frontend, repo/config) whose findings were individually re-verified against the code before issue creation. Several subagent claims were **rejected as false positives** (see §10).

## 2. Totals

| Metric | Count |
|---|---|
| Files inspected | ~60 |
| Verified bugs | 9 |
| Verified security issues | 3 |
| Verified enhancement opportunities | 6 |
| GitHub issues created | **18 (#7–#24)** |
| Findings rejected as false positives | 4 |

## 3. Issues by priority

### P1 — High

| # | Issue | Tech |
|---|---|---|
| #7 | `analyze-sentinel2` returns fabricated NDVI stats labeled `real_sentinel2` when no raster service exists (**reproduced live**) | TypeScript / geospatial |
| #8 | `/api/change/mask` renders hardcoded synthetic hotspots for NDVI analyses | TypeScript / SVG |
| #9 | Dockerfile cannot build or run (missing lockfile, `NODE_ENV`, devDeps) | Docker / Node |
| #10 | 7 npm audit vulnerabilities incl. critical `maplibre-gl` XSS bypass | npm / security |

### P2 — Medium

| # | Issue | Tech |
|---|---|---|
| #11 | Unbounded in-memory caches (`previewCache`, `overviewRasterCache`, etc.) → memory exhaustion | TypeScript / Node |
| #12 | Missing input validation on ingest + change-analysis endpoints | TypeScript / Express |
| #13 | `geojson_polygon` unvalidated → HTTP 500 (**reproduced**) | TypeScript / Express |
| #14 | "between Month Year and Month Year" truncates end date to day 28 (**reproduced**) | TypeScript |
| #15 | Spectral engine mixes 10 m/20 m bands, no resampling or dimension checks | Geospatial / GeoTIFF |
| #16 | Unsanitized `setHTML` popup content → DOM XSS vector | React / MapLibre |
| #17 | No backend API tests, no component tests, no CI | Testing / DevOps |
| #18 | All data in-memory only; no persistence | Architecture |
| #19 | API failures only `console.error` — no user-facing errors | React / UX |
| #23 | Mock endpoints return fabricated scores without `data_mode` labels | TypeScript / API honesty |

### P3 — Low

| # | Issue | Tech |
|---|---|---|
| #20 | `.env.example` drift (`COPERNICUS_CDSE_CATALOGUE_URL` unused, `RENDER_PORT` missing, `VITE_DEMO_MODE` misleading) | Docs / config |
| #21 | Committed artifacts (`nashik-test.json`, `.gmp_cache/`), missing hygiene files | Repo hygiene |
| #22 | Missing ARIA labels / color-only status indicators | React / a11y |
| #24 | Wildcard CORS + no rate limiting | Express / security |

**P0:** none found — no remotely exploitable unauthenticated RCE or committed secrets were verified. The closest candidates (fabricated "real" analysis results, dependency CVEs) were rated P1.

## 4. Existing mocked / incomplete features

- `/api/search/semantic`, `/api/search/image`, `/api/change/analyze`, `/api/scenes`, `/api/ingest`, `/api/review`, `/api/provenance` — all operate on 10 seeded synthetic scenes; image "search" ignores the uploaded image entirely.
- `models/` and `vector_store/` contain only `.gitkeep` — no embedding model or vector index exists despite the SIH problem statement's focus on semantic retrieval.
- `RASTER_SERVICE_URL` Python microservice is optional and absent; `analyze-sentinel2` silently substitutes a seasonal model (issue #7), while `analyze-built-up` has a genuine in-process COG spectral engine.
- Google Maps context view requires `VITE_GOOGLE_MAPS_API_KEY`; degrades gracefully without it.
- Persistence: everything resets on restart (issue #18).

## 5. Critical architectural weaknesses

1. **Single 5k-line `server.ts`** mixes routing, upstream clients, caching, spectral math, parsing, and HTML/SVG generation — hard to test and review (issue #17 proposes the first test seam).
2. **Data-integrity labeling:** synthetic results are presented with `real_sentinel2`/`Real NDVI calculation` provenance strings (issues #7, #8, #23).
3. **No persistence layer** — the app is a demo shell, not a system of record (issue #18).
4. **Unbounded resource usage** — caches, `express.json({limit:'50mb'})`, and per-request upstream fan-out with no rate limiting (issues #11, #24).
5. **Monorepo-by-accident:** frontend parser logic is duplicated between `server.ts` and `src/features/semantic-search/parser/` (e.g. temporal parsing bug #14 likely exists in both — contributors should check).

## 6. Recommended next priorities

1. **#7 + #8** — stop presenting fabricated analysis as real (data integrity is the product's core claim).
2. **#9** — make the Docker image actually run.
3. **#10** — clear the critical `maplibre-gl` advisory.
4. **#13, #14, #12** — cheap, high-confidence bug fixes (good onboarding wins).
5. **#17** — CI + backend tests so subsequent fixes are verifiable.
6. **#18** — persistence, if the project graduates from hackathon MVP.

## 7. Good first issues (beginner-friendly, independently actionable)

- **#13** geojson_polygon 500 → 400 validation
- **#14** end-of-month `-28` truncation (+ tests)
- **#10 (partially)** dependency bumps after #17 CI exists — or start with `npm audit fix`
- **#16** popup XSS escaping
- **#19** user-facing error states
- **#20** env-var/docs reconciliation
- **#21** repo hygiene files
- **#22** ARIA labels

## 8. Independently parallelizable workstreams

- **Backend correctness:** #7, #8, #12, #13, #14, #15, #11 (all `server.ts` — sequence or split by function area to avoid conflicts).
- **Frontend:** #16, #19, #22 (different files, safe in parallel).
- **Infra:** #9 (Dockerfile), #10 (deps), #17 (CI/tests), #24 (CORS/rate-limit) — mostly disjoint files.
- **Docs/hygiene:** #20, #21 — trivial, can land anytime.
- **Architecture:** #18 (persistence) should wait until #17 exists.

## 9. Findings that could NOT be verified / were rejected

| Claim (source) | Verdict |
|---|---|
| `resolvedLocation` used before definition → ReferenceError in `SemanticSearch.tsx:124` (subagent) | **False positive** — `const` is initialized during render before any event handler can fire; `handleSelectPair` is only invoked post-render. |
| Nominatim `boundingbox` index order swapped in `locationResolver.ts` and `server.ts` (subagent) | **False positive** — code correctly maps `[south, north, west, east]`; confirmed by live `/api/location/resolve` output and the type comment at `locationResolver.ts:362`. |
| `locationCache` evicts wrong entry (subagent) | **False positive** — Map insertion order ≈ age order since entries are never re-inserted on hit; FIFO eviction is correct. |
| Preview-handler GeoTIFF calls lack try/catch (subagent) | **False positive** — the COG block is wrapped in `try/catch` (~L2074-2133). |
| ReviewQueue optimistic update without rollback (subagent) | **False positive** — state updates happen only *after* `await reviewCandidate` succeeds; failure path just logs (the real issue is no user-facing error → folded into #19). |
| axios/express/leaflet specific CVEs (subagent) | **Not verified** — installed versions (`axios@1.23.0`, `express@4.22.3`) already resolve newer than claimed; actual `npm audit` output used instead for #10. |
| Secrets in logs | **Not found** — CDSE token values are never logged; only status messages. |
| `RASTER_SERVICE_URL` SSRF | Downgraded — env var is operator-controlled config, not request input; folded into hardening context rather than a standalone issue. |
| Ingest/review ID race conditions | Not issued — handlers are synchronous between read and write in Node's single-threaded model; no `await` gap exists. |

## 10. Issue index

| # | Title | Labels |
|---|---|---|
| #7 | fix(api): analyze-sentinel2 returns fabricated NDVI statistics labeled as real Sentinel-2 analysis | bug, P1 |
| #8 | fix(api): /api/change/mask renders hardcoded synthetic hotspots regardless of analysis results | bug, P1 |
| #9 | fix(docker): Dockerfile cannot build or run the application | bug, P1 |
| #10 | chore(deps): remediate 7 npm audit vulnerabilities including critical maplibre-gl XSS bypass | security, P1 |
| #11 | fix(server): unbounded in-memory caches can exhaust process memory | bug, P2 |
| #12 | fix(api): missing input validation on ingest and change-analysis endpoints | bug, P2 |
| #13 | fix(api): geojson_polygon input is not validated and crashes with HTTP 500 | bug, P2, good first issue |
| #14 | fix(parser): 'between <Month> <Year> and <Month> <Year>' queries truncate the end date to day 28 | bug, P2, good first issue |
| #15 | fix(geospatial): spectral engine mixes 10 m and 20 m Sentinel-2 bands without resampling or alignment checks | bug, P2 |
| #16 | fix(security): unsanitized marker data injected via setHTML in MapView popups | security, P2, good first issue |
| #17 | test: add backend API tests and a CI workflow | enhancement, P2 |
| #18 | feat: add persistent storage — all application data is currently in-memory only | enhancement, P2 |
| #19 | fix(ui): API failures are only logged to console — users get no error feedback | bug, P2, good first issue |
| #20 | docs: reconcile .env.example and docs with the environment variables the code actually reads | documentation, P3, good first issue |
| #21 | chore: remove committed artifacts and add missing project-hygiene files | documentation, P3, good first issue |
| #22 | a11y: add ARIA labels/text alternatives to map controls and status indicators | bug, P3, good first issue |
| #23 | feat(api): clearly label mock/simulated endpoints or implement real equivalents | enhancement, P2 |
| #24 | chore(security): restrict wildcard CORS and add rate limiting to expensive endpoints | security, P3 |
