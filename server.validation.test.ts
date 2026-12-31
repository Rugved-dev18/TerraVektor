import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { startServer } from './server';

let server: Server;
let url: string;
const realFetch = globalThis.fetch;
const pair = { before_product_id: 'before', after_product_id: 'after' };
const bbox = [73.75, 18.45, 73.95, 18.65];

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('RASTER_SERVICE_URL', 'https://raster.example.invalid');
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const destination = String(input);
    if (destination.startsWith('http://127.0.0.1:')) return realFetch(input, init);
    if (destination.startsWith('https://catalogue.dataspace.copernicus.eu/')) {
      return Response.json({ Id: destination.includes('(before)') ? 'before' : 'after', Name: 'S2A_TEST', ContentDate: { Start: '2025-01-01' } });
    }
    if (destination === 'https://raster.example.invalid/analyze-built-up') {
      const body = JSON.parse(String(init?.body));
      return Response.json({ success: true, data_mode: 'test_fixture', metrics: {}, candidates: [], thresholds: {
        ndbi_increase_threshold: body.ndbi_increase_threshold,
        ndvi_decrease_threshold: body.ndvi_decrease_threshold,
        min_area_pixels: body.min_area_pixels
      } });
    }
    throw new Error('Unexpected outbound request: ' + destination);
  }));
  server = await startServer(0);
  if (!server.listening) await new Promise<void>(resolve => server.once('listening', resolve));
  url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function post(path: string, payload: object) {
  return realFetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
}

describe('API input validation', () => {
  it.each([
    ['latitude', 91], ['longitude', 'abc'], ['cloud_percentage', -1],
    ['resolution', 0], ['acquisition_date', 'not a date'], ['bbox', '1,2,0,4'],
    ['bbox', '1,,3,4'], ['latitude', null]
  ])('rejects invalid ingest %s (%s)', async (field, value) => {
    const response = await post('/api/ingest', { [field]: value });
    expect(response.status).toBe(400);
    expect((await response.json()).detail).toContain(field);
  });

  it('preserves valid zero coordinates and cloud cover', async () => {
    const response = await post('/api/ingest', { scene_name: 'Zero regression', latitude: 0, longitude: 0, cloud_percentage: 0 });
    expect(response.status).toBe(200);
    const { scene_id } = await response.json();
    const scenes = await (await realFetch(url + '/api/scenes')).json();
    expect(scenes.find((scene: { id: number }) => scene.id === scene_id)).toMatchObject({ latitude: 0, longitude: 0, cloud_percentage: 0 });
  });

  it.each(['/api/change/analyze-built-up', '/api/change/analyze-sentinel2'])('rejects invalid bounding boxes at %s', async endpoint => {
    for (const aoi_bbox of [[1, 2, 0, 4], [1, 2, 3, 91], [1, 2, 3], ['1', 2, 3, 4], null]) {
      const response = await post(endpoint, { ...pair, aoi_bbox });
      expect(response.status).toBe(400);
      expect((await response.json()).detail).toContain('aoi_bbox');
    }
  });
  it.each([
    ['ndbi_increase_threshold', '0.1'], ['ndbi_increase_threshold', 3],
    ['ndvi_decrease_threshold', 0.2], ['min_area_pixels', 0], ['min_area_pixels', 1.5]
  ])('rejects invalid built-up %s (%s)', async (field, value) => {
    const response = await post('/api/change/analyze-built-up', { ...pair, aoi_bbox: bbox, [field]: value });
    expect(response.status).toBe(400);
    expect((await response.json()).detail).toContain(field);
  });
  it('accepts valid built-up input and passes thresholds to the raster service', async () => {
    const thresholds = { ndbi_increase_threshold: 0.1, ndvi_decrease_threshold: -0.1, min_area_pixels: 10 };
    const response = await post('/api/change/analyze-built-up', { ...pair, aoi_bbox: bbox, ...thresholds });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ thresholds, metadata: { aoi_bbox: bbox } });
  });
  it('rejects invalid review fields', async () => {
    for (const payload of [{ decision: 'unknown' }, { decision: 'confirmed', comment: 1 }]) {
      const response = await post('/api/review/1', payload);
      expect(response.status).toBe(400);
      expect((await response.json()).detail).toBeTruthy();
    }
  });
  it('rejects invalid persistence inputs', async () => {
    for (const payload of [{ candidate: [], temporal_scenes: [] }, { candidate: {}, temporal_scenes: [null] }, { candidate: {}, temporal_scenes: [], zone: 61 }, { candidate: {}, temporal_scenes: [], tile_bbox: [3, 2, 1, 4] }]) {
      const response = await post('/api/change/candidate-persistence', payload);
      expect(response.status).toBe(400);
      expect((await response.json()).detail).toBeTruthy();
    }
  });
});
