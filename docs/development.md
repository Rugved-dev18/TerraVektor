# TerraVektor Development Guide

## 1. Prerequisites

- **Node.js**: v20 or v22 (Node.js 22 LTS recommended)
- **Package Manager**: `npm`
- **Port**: 3000 (primary application port)

## 2. Environment Setup

Copy `.env.example` to `.env` if local environment overrides are needed:
```bash
cp .env.example .env
```

Node 20.12+ and Node 22+ load the optional `.env` at server startup. Exported shell or hosting-platform variables take precedence. On older Node 20 releases, set server variables in the shell or hosting environment instead.

Key environment variables (see `.env.example` for the full list with comments). Server variables are read by `server.ts` via `process.env`; client variables are read in `src/` via `import.meta.env` and are exposed to the browser, so do not put secrets in them.

Server variables (`process.env` in `server.ts`):
- `PORT`: Server port. Takes precedence over `RENDER_PORT`; when neither is set, the server falls back to `3000`.
- `RENDER_PORT`: Optional fallback port, used only when `PORT` is not set. Render provides `PORT`.
- `NODE_ENV`: Set to `production` to serve the built frontend from `dist/`; otherwise the Vite dev server is used.
- `DEMO_MODE`: Set to `'true'` to force synthetic simulation data without internet connectivity.
- `VITE_DEMO_MODE`: Also enables demo mode when set to `'true'`. Despite the `VITE_` prefix, it is read server-side via `process.env` in `server.ts` and is not exposed to the client; the frontend demo toggle is separate and uses `localStorage` and the `?demo_mode` URL parameter.
- `CDSE_ACCESS_TOKEN`: Optional pre-obtained CDSE access token. When set, it is used directly instead of requesting a token with the credentials below.
- `CDSE_USERNAME` / `CDSE_PASSWORD`: Optional credentials for higher rate limits on Copernicus CDSE.
- `COPERNICUS_CDSE_CLIENT_ID` / `COPERNICUS_CDSE_CLIENT_SECRET`: CDSE OAuth client credentials. The client ID defaults to `cdse-public` when not set.
- `RASTER_SERVICE_URL`: URL to external Python raster processing microservice (default: `http://localhost:8001`).

Client variables (`import.meta.env` in `src/`):
- `VITE_API_URL`: Base URL the frontend uses for API requests.
- `VITE_GOOGLE_MAPS_API_KEY`: Google Maps API key used to load the map.

## 3. Dependency Management & Scripts

Scripts defined in `package.json`:

```bash
# Install dependencies
npm install

# Start development server (serves Express API and Vite frontend on port 3000)
npm run dev

# Run TypeScript type check (lint)
npm run lint

# Build production bundle (tsc && vite build)
npm run build

# Start production server
npm start
```

## 4. Architecture Conventions

- **Frontend Feature Colocation**:
  - Investigation map and candidate inspection panel belong in `src/features/investigation/components/`.
  - Sentinel-2 catalogue maps belong in `src/features/discovery/components/`.
  - Global navigation and shared widgets belong in `src/components/`.
- **Backend Entrypoint**:
  - `server.ts` is the single root entrypoint coordinating API routes and Vite middleware.
- **Python Raster Microservice Setup (Optional / Isolated)**:
  - If heavy GDAL/rasterio calculations are needed, start the Python worker on port 8001.
  - When offline, TerraVektor seamlessly falls back to its built-in JavaScript/TypeScript spectral calculation engine.
