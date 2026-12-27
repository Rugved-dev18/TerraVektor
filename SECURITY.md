# Security Policy

## Supported Versions

TerraVektor is currently in active pre-1.0 development (v1.0.0 in
`package.json`). Only the latest commit on the default branch (`main`) receives
security fixes.

| Version | Supported |
|---|---|
| `main` (latest) | ✅ |
| Tagged releases | Only the most recent tag, if/when published |
| Older commits | ❌ |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Report privately via either:

1. **GitHub Private Vulnerability Reporting** — use the repository's
   *Security → Report a vulnerability* flow (enabled on
   `github.com/Rugved-dev18/TerraVektor`), or
2. **Direct contact** — reach the maintainer through the contact channel listed
   in the repository profile.

Please include:

- A description of the vulnerability and its potential impact
- Steps to reproduce (requests, payloads, or UI steps)
- Affected component (`server.ts` endpoint, frontend page, dependency, etc.)
- Any suggested mitigation, if you have one

We aim to acknowledge reports within **72 hours** and will keep you updated on
progress. Please give us a reasonable window to fix the issue before any
public disclosure.

## Scope & Threat Model

TerraVektor is designed primarily as a **local / single-operator research
tool**, but it is increasingly deployed publicly. Please consider the
following when reporting:

**In scope:**

- Injection flaws in the Express API (`server.ts`) — e.g. OData filter
  injection via `geojson_polygon`, unvalidated numeric/geospatial input
- XSS in the React frontend (e.g. unsanitized `setHTML` popup content in
  `src/components/MapView.tsx`)
- Exposure of secrets, tokens, or credentials (code, logs, committed files)
- Vulnerable runtime dependencies (`npm audit` findings — see issue #10)
- Abuse of upstream-proxying endpoints (`/api/sentinel2/*`,
  `/api/semantic-retrieval`) for quota exhaustion or SSRF
- Authentication/authorization bypasses on state-changing endpoints
  (`/api/ingest`, `/api/review/*`)

**Out of scope / known limitations:**

- Wildcard CORS and absent rate limiting are **known issues** tracked in
  issue #24 — reports duplicating it will be linked, not treated as new.
- All application data is stored **in memory only**; there is no database to
  breach. Data loss on restart is expected behavior (issue #18).
- The demo/mock endpoints intentionally return synthetic data; that is a
  labeling concern (issues #7, #8, #23), not a vulnerability, unless it can be
  leveraged for harm.
- Self-XSS or issues requiring the victim to paste malicious input
  themselves.
- Vulnerabilities in upstream services (Copernicus CDSE, OpenStreetMap
  Nominatim, Google Maps) — report those to the respective providers.
- Missing hardening on a developer's own machine beyond the defaults.

## Security-Relevant Configuration

- **Secrets:** never commit `.env` files — `.env` is gitignored.
  `.env.example` contains variable *names* only. CDSE credentials
  (`CDSE_USERNAME`/`CDSE_PASSWORD`, `CDSE_ACCESS_TOKEN`,
  `COPERNICUS_CDSE_CLIENT_ID`/`_SECRET`) are optional and should be treated as
  sensitive.
- **`RASTER_SERVICE_URL`** points the server at an optional Python microservice;
  only set it to a service you control.
- **`VITE_GOOGLE_MAPS_API_KEY`** is bundled into client-side code by design —
  restrict the key in Google Cloud (HTTP referrers, API scope) before
  deploying publicly.
- **Binding:** the server listens on `0.0.0.0` — do not expose it directly to
  the internet without a reverse proxy, TLS, and the rate limiting/CORS fixes
  tracked in issue #24.

## Dependency Security

Run `npm audit` regularly. As of the latest audit (Dec 2026) there are
**7 known vulnerabilities (5 critical, 2 moderate)** — tracked in issue #10,
including a critical `maplibre-gl` XSS-sanitizer bypass. Until dependencies are
upgraded, avoid deploying the app on untrusted networks.

## Acknowledgements

We appreciate responsible disclosure. With your permission, we will credit
reporters in release notes (or anonymously, if preferred).
