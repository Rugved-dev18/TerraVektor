# TerraVektor

**Semantic retrieval and multi-temporal change analysis of Sentinel-2 satellite imagery** — query a place in plain English, get real satellite scenes from the Copernicus Data Space Ecosystem, and detect where the land surface actually changed.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Built for **Smart India Hackathon 2026 — Problem Statement 26227**.

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Overview

Satellite imagery archives are enormous and hard to search. TerraVektor lets a non-specialist ask questions like *"Show urban growth in Pune between January 2024 and October 2024"* and get back:

1. A resolved geographic area (via OpenStreetMap Nominatim geocoding, with preset fallbacks for major Indian cities)
2. Real Sentinel-2 L2A/L1C scenes from the **Copernicus Data Space Ecosystem (CDSE)** matching that area and time range
3. Spectral change analysis — vegetation (NDVI), built-up surface (NDBI), and water masking (NDWI/MNDWI) computed from actual satellite bands
4. Interactive before/after investigation with candidate change regions, temporal evidence timelines, and analyst review

**Intended users:** analysts, researchers, and students doing geospatial change detection — originally built as a functional MVP for SIH 2026.

The app is a single Node.js process: an Express API plus a React/Vite frontend served from the same port. All catalog and scene data comes from live CDSE queries (with in-memory caching); scene/change records and analyst reviews are stored **in memory only** and reset on restart.

## Key Features

- **Sentinel-2 Discovery** — search the live CDSE OData catalogue by bounding box, date range, cloud-cover threshold, and product level (`S2MSI2A` / `S2MSI1C`), with interactive AOI drawing and regional presets on a Leaflet map
- **Scene previews** — `GET /api/sentinel2/preview/:productId` streams JPEG previews of real products
- **Semantic retrieval** — `POST /api/semantic-retrieval` parses natural-language queries into AOI + date range + phenomenon, resolves the location, and pairs Before/After scenes
- **Location resolution** — `GET/POST /api/location/resolve` geocodes place names via Nominatim with ambiguity handling and AOI preset fallback
- **Spectral change analysis** — `POST /api/change/analyze-sentinel2` (ΔNDVI) and `POST /api/change/analyze-built-up` (ΔNDBI + ΔNDVI with water masking) over real Sentinel-2 bands, producing SVG change masks and candidate regions
- **Investigation workspace** — swipe/compare views, temporal evidence timeline and line chart, candidate persistence scoring
- **Analyst review** — confirm/reject/needs-review workflow with audit history (`/api/review`, `/api/reviews`)
- **Provenance** — per-scene processing lineage (`/api/provenance`)
- **Demo mode** — `DEMO_MODE=true`, `?demo_mode=true`, or the UI toggle forces synthetic data without CDSE access
- **Exports** — PDF export of change analysis and evidence image export (client-side, jsPDF/html2canvas)

## Architecture

```
┌────────────────────────────────────────────────────────────┐
│              React 18 + TypeScript + Vite SPA              │
│  src/app · src/pages · src/features · src/components       │
│  Leaflet / MapLibre GL / Google Maps (optional) / Recharts │
└──────────────────────────┬─────────────────────────────────┘
                           │ REST (/api/*), same origin
                           ▼
┌────────────────────────────────────────────────────────────┐
│            Express + tsx — server.ts (~5k lines)           │
│  Routes · CDSE OData client + Keycloak auth · in-memory    │
│  cache/store · spectral index engine (NDVI/NDBI/NDWI)      │
│  NL query parser · Nominatim geocoder · SVG mask renderer  │
│  Dev: Vite middleware · Prod: express.static(dist)         │
└───────┬──────────────────────────────┬─────────────────────┘
        │ HTTPS                        │ HTTPS (optional)
        ▼                              ▼
 Copernicus CDSE                 OpenStreetMap
 OData catalogue +                Nominatim
 sentinel-cogs (rasters)          geocoder
        │
        ▼ (optional, RASTER_SERVICE_URL)
 Python raster microservice (rasterio/NumPy) — falls back to
 the built-in JS spectral engine when offline
```

- **Frontend** is organized by feature: `src/features/discovery` (AOI selection, Leaflet map), `src/features/investigation` (Google Maps context view, temporal evidence), `src/features/semantic-search` (NL query parser with tests).
- **Backend** is a single file, `server.ts`, which mounts Vite in dev middleware mode or serves `dist/` when `NODE_ENV=production`.
- **Caching:** Sentinel-2 search results are cached in memory for 1 hour (`force_refresh: true` bypasses); geocoding results for 24 hours.
- See [docs/architecture.md](docs/architecture.md), [docs/api.md](docs/api.md), and [docs/satellite-data.md](docs/satellite-data.md) for deeper detail.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| Maps | Leaflet, MapLibre GL, react-map-gl, `@vis.gl/react-google-maps` (optional), Google Maps JS API (optional key) |
| Charts/UI | Recharts, Lucide icons, jsPDF, html2canvas |
| Backend | Node.js, Express 4, tsx, TypeScript 5 |
| Geospatial | geotiff, jpeg-js, Turf.js (`@turf/helpers`, `@turf/simplify`) |
| External APIs | Copernicus CDSE OData + sentinel-cogs, OpenStreetMap Nominatim |
| Testing | Vitest |
| Package manager | npm (`bun.lock` is also present; npm is what the scripts assume) |

## Prerequisites

- **Node.js 20 or 22** (LTS recommended) and npm
- Internet access for live features: Copernicus CDSE catalogue and OpenStreetMap Nominatim
- *Optional:* a Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) for the Google Maps context view — the app degrades gracefully without it
- *Optional:* the Python raster microservice (see `RASTER_SERVICE_URL`); not required — the built-in JS spectral engine is used as fallback

## Installation

```bash
git clone https://github.com/Rugved-dev18/TerraVektor.git
cd TerraVektor
npm install
cp .env.example .env   # optional — all variables have safe defaults/are optional
```

## Configuration

All variables are optional; copy `.env.example` to `.env` to override.

| Variable | Purpose | Required | Safe example |
|---|---|---|---|
| `PORT` | Server port | No | `3000` |
| `RENDER_PORT` | Port override used on Render (checked after `PORT`) | No | `10000` |
| `NODE_ENV` | Set to `production` to serve the built `dist/` instead of Vite dev middleware | No | `production` |
| `DEMO_MODE` | Force demo/synthetic data (`'true'`) | No | `true` |
| `VITE_DEMO_MODE` | Same as `DEMO_MODE`, exposed to the client build | No | `true` |
| `COPERNICUS_CDSE_CATALOGUE_URL` | Listed in `.env.example` but **not currently read** — the catalogue URL is hardcoded in `server.ts` | No | — |
| `CDSE_USERNAME` / `CDSE_PASSWORD` | CDSE account credentials for authenticated OData access (password grant) | No | — |
| `COPERNICUS_CDSE_CLIENT_ID` / `COPERNICUS_CDSE_CLIENT_SECRET` | OAuth client credentials for CDSE token endpoint | No | — |
| `CDSE_ACCESS_TOKEN` | Pre-issued CDSE bearer token; skips token acquisition | No | — |
| `RASTER_SERVICE_URL` | Optional Python raster microservice base URL | No | `http://localhost:8001` |
| `VITE_API_URL` | API base URL for the frontend; empty = same origin | No | `''` |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JS API key for the context map view | No | — |

Demo mode can also be toggled per-request: `?demo_mode=true` query param, `demo_mode` in the request body, the `x-demo-mode: true` header, or the in-app toggle (persisted in `localStorage`).

## Usage

### Development

```bash
npm run dev        # tsx server.ts — API + Vite middleware on http://localhost:3000
```

Open http://localhost:3000 — the app lands on the **Investigate** (semantic search) page.

### Production

```bash
npm run build      # tsc + vite build + server typecheck → dist/
NODE_ENV=production npm start   # serves API + dist/ on $PORT
```

### Example API calls

```bash
# Health / connectivity
curl http://localhost:3000/api/health

# Resolve a place name to a bounding box (OpenStreetMap Nominatim)
curl "http://localhost:3000/api/location/resolve?q=Pune"

# Search live Sentinel-2 scenes over an AOI
curl -X POST http://localhost:3000/api/sentinel2/search \
  -H "Content-Type: application/json" \
  -d '{"bbox":[73.70,18.40,74.05,18.70],"start_date":"2024-05-01","end_date":"2024-05-15","max_cloud_cover":30,"product_type":"S2MSI2A","limit":5}'

# Natural-language retrieval: parses query, resolves location, pairs before/after scenes
curl -X POST http://localhost:3000/api/semantic-retrieval \
  -H "Content-Type: application/json" \
  -d '{"query":"Show urban growth in Pune between January 2024 and October 2024"}'

# Built-up change analysis between two products
curl -X POST http://localhost:3000/api/change/analyze-built-up \
  -H "Content-Type: application/json" \
  -d '{"before_product_id":"<id>","after_product_id":"<id>","aoi_bbox":[73.7,18.4,74.05,18.7]}'
```

Expected health response when CDSE is reachable:

```json
{"status":"healthy","data_mode":"live_sentinel2","cdse_connected":true,"services":{"embedding":"active","vector_search":"active","change_detection":"active","image_preprocessing":"active","provenance":"active"}}
```

When CDSE is unreachable the API returns `503` with `data_mode: "upstream_unavailable"` rather than fabricating data — use demo mode (`?demo_mode=true`) for offline work.

## API Reference

Full details in [docs/api.md](docs/api.md). Summary of routes in `server.ts`:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service health + CDSE connectivity |
| GET/POST | `/api/location/resolve` | Geocode a place name to AOI bbox/center |
| GET | `/api/scenes` · `/api/scenes/:sceneId` | List / get in-memory scene records |
| POST | `/api/ingest` | Ingest a scene record |
| POST | `/api/search/semantic` · `/api/search/image` | Mock semantic / image-similarity search over scene records |
| POST | `/api/sentinel2/search` (also GET) | Query live CDSE Sentinel-2 catalogue |
| GET | `/api/sentinel2/preview/:productId` | Stream scene preview imagery |
| POST | `/api/semantic-retrieval` | NL query → AOI + dates + before/after scene pairing |
| POST | `/api/change/analyze` | Mock change analysis over scene records |
| POST | `/api/change/analyze-sentinel2` | ΔNDVI vegetation change over real bands |
| POST | `/api/change/analyze-built-up` | ΔNDBI/ΔNDVI built-up expansion with water mask |
| GET | `/api/change/mask/:analysisId` · `/api/change/built-up-mask/:analysisId` | SVG change masks |
| GET | `/api/change/analyses` | List cached spectral analyses |
| GET | `/api/change/candidates` · `/api/change/change/:changeId` | Change candidate records |
| POST | `/api/change/candidate-persistence` | Multi-temporal persistence evidence for a candidate |
| POST | `/api/review/:candidateId` · GET `/api/reviews/:candidateId` | Analyst review submit / history |
| GET | `/api/provenance/:sceneId` · `/api/provenance/:sceneId/history` | Processing lineage |

## Project Structure

```
TerraVektor/
├── server.ts               # Express backend + API + frontend serving (~5k lines)
├── index.html              # Vite entry HTML
├── src/
│   ├── app/App.tsx         # App shell, routing, health, demo-mode toggle
│   ├── components/         # Sidebar, shared map components
│   ├── pages/              # Dashboard, Sentinel2Search, SemanticSearch,
│   │                       # ChangeAnalysis, EvidenceStudio, SimilarLocations,
│   │                       # ReviewQueue, ImageSearch, DataManagement, SystemStatus
│   ├── features/
│   │   ├── discovery/      # AOI selection + Leaflet map
│   │   ├── investigation/  # Google Maps view, evidence timeline/chart
│   │   └── semantic-search/# NL query parser (intent, location, temporal)
│   ├── services/api.ts     # Axios API client
│   └── types/              # Shared TypeScript types
├── docs/                   # api.md, architecture.md, development.md, satellite-data.md
├── models/                 # Placeholder for AI models (.gitkeep)
├── vector_store/           # Placeholder for vector indices (.gitkeep)
├── nashik-test.json        # Saved sample API response (test artifact)
├── package.json · tsconfig*.json · vite/vitest/tailwind configs
├── Dockerfile · .env.example · LICENSE · metadata.json
└── bun.lock                # Bun lockfile (npm also works; package-lock.json is generated locally)
```

## Testing

```bash
npm run test:run   # Vitest — currently 25 tests (semantic-search parser: intent, location resolver, temporal parser)
npm run lint       # tsc --noEmit for src and server
npm run build      # full production build (typecheck + vite build)
```

Note: `locationResolver.test.ts` exercises the Nominatim client with mocked network behavior; the suite took ~19 s on a dev machine.

## Deployment

- **Node host / VM:** `npm ci && npm run build && NODE_ENV=production npm start` — the server binds `0.0.0.0:$PORT` (falls back to `RENDER_PORT`, then `3000`) and serves the SPA with client-side routing fallback.
- **Docker:** a `Dockerfile` (node:20-alpine) exists, **but it is currently broken** — see Known Limitations. Until fixed, deploy without Docker or patch the image first.
- **Render/Cloud Run:** keep-alive timeouts are already tuned (120 s) for reverse proxies; set `PORT`/`RENDER_PORT` as needed.
- No database or external service is required to boot; CDSE/Nominatim outages degrade features gracefully and demo mode covers fully offline demos.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `/api/health` returns `503 upstream_unavailable` | CDSE catalogue unreachable or blocked — check internet/VPN; use `?demo_mode=true` for offline work |
| Location resolves to `ambiguous`/`unresolved` | Add state/country (e.g. "Pune, Maharashtra") or pick an AOI preset on the Discover map |
| Sentinel-2 search returns `demo_fallback` scenes | Live CDSE query failed or timed out; retry or use **Force Live CDSE** / `force_refresh: true` |
| Blank Google Maps panel | Missing/invalid `VITE_GOOGLE_MAPS_API_KEY`, or Maps JS API not enabled on the key — the panel shows setup instructions |
| Changes/analyses disappear after restart | All records are in-memory by design; there is no persistent database yet |
| `npm ci` fails | `package-lock.json` is not committed (only `bun.lock`); use `npm install` or commit a lockfile |
| Docker container crashes on boot | Known bug: image never sets `NODE_ENV=production` and omits devDependencies, so the Vite-dev branch runs without `vite` installed |

## Known Limitations

Implemented vs. planned — please don't assume more than this:

- **In-memory only:** scenes, change candidates, reviews, and analysis caches reset on restart (health reports `"database": "in-memory (migrated)"`).
- **Mock services remain:** `/api/search/semantic`, `/api/search/image`, `/api/change/analyze`, `/api/scenes`, `/api/ingest`, `/api/review`, and `/api/provenance` operate on seeded in-memory records, not a real embedding/vector pipeline (`models/` and `vector_store/` are placeholders).
- **Real spectral pipeline:** `/api/change/analyze-sentinel2`, `/api/change/analyze-built-up`, and `/api/semantic-retrieval` do run live CDSE + spectral math, but depend on upstream raster availability and the optional Python microservice fallback.
- **Docker image is broken** (see Troubleshooting).
- **`COPERNICUS_CDSE_CATALOGUE_URL`** is documented in `.env.example` but unused — the endpoint is hardcoded.
- Sentinel-2 is the only live data source; the seeded Landsat-8/Sentinel-2 "Scenes Archive" records are synthetic.

## Contributing

Issues and pull requests welcome. Please run `npm run lint`, `npm run test:run`, and `npm run build` before submitting. Follow the existing feature-folder conventions described in [docs/development.md](docs/development.md).

## License

[MIT](LICENSE) © 2026 Rugved_018

## Acknowledgements

- **Smart India Hackathon 2026** — Problem Statement 26227: Semantic Retrieval and Multi-Temporal Change Analysis of Satellite Imagery
- **Copernicus / ESA** — Sentinel-2 data via the Copernicus Data Space Ecosystem
- **OpenStreetMap / Nominatim** — geocoding
- Open-source libraries: React, Vite, Express, Leaflet, MapLibre GL, Turf.js, Recharts
