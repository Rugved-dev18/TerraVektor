import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';

let child: ChildProcess | undefined;
let baseUrl: string;
const firstBbox = [73, 18, 74, 19];
const secondBbox = [75, 20, 76, 21];

beforeAll(async () => {
  const reservation = createServer();
  await new Promise<void>((resolve, reject) => {
    reservation.once('error', reject);
    reservation.listen(0, '127.0.0.1', () => resolve());
  });
  const address = reservation.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const port = address.port;
  await new Promise<void>((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
  baseUrl = `http://127.0.0.1:${port}`;

  child = spawn(process.execPath, ['--import', 'tsx', '--import', './tests/change-mask-upstream.mjs', 'server.ts'], {
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), RASTER_SERVICE_URL: 'http://raster.invalid', DEMO_MODE: 'false', VITE_DEMO_MODE: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise<void>((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error('Server did not start: ' + output)), 10000);
    child!.stdout!.on('data', data => {
      output += String(data);
      if (output.includes('Server listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child!.stderr!.on('data', data => { output += String(data); });
    child!.once('error', error => { clearTimeout(timer); reject(error); });
    child!.once('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code + '\n' + output)); });
  });
}, 15000);

afterAll(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise<void>(resolve => child!.once('exit', () => resolve()));
    child.kill();
    await exited;
  }
});

async function analyze(endpoint: string, bbox: number[], before = 'before', after = 'after') {
  const response = await fetch(baseUrl + '/api/change/' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ before_product_id: before, after_product_id: after, aoi_bbox: bbox }),
  });
  expect(response.status).toBe(200);
  return await response.json() as { analysis_id: string; change_mask_url: string };
}

async function mask(url: string) {
  const response = await fetch(baseUrl + url);
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('image/svg+xml');
  return response.text();
}

describe('change mask endpoints', () => {
  it('uses each analysis aggregate without implying pixel locations', async () => {
    const first = await analyze('analyze-sentinel2', firstBbox);
    const second = await analyze('analyze-sentinel2', secondBbox);
    expect(first.analysis_id).not.toEqual(second.analysis_id);
    const firstSvg = await mask(first.change_mask_url);
    const secondSvg = await mask(second.change_mask_url);
    expect(firstSvg).toContain('Changed: 20.0% | Mean NDVI delta: -0.100');
    expect(secondSvg).toContain('Changed: 40.0% | Mean NDVI delta: +0.200');
    expect(firstSvg).not.toEqual(secondSvg);
    for (const svg of [firstSvg, secondSvg]) {
      expect(svg).toContain('Pixel locations unavailable');
      expect(svg).not.toMatch(/<circle|Hotspot|Land Clearing/);
    }
  });

  it('labels fallback estimates instead of claiming measured pixels', async () => {
    const result = await analyze('analyze-sentinel2', firstBbox, 'fallback-before', 'fallback-after');
    const svg = await mask(result.change_mask_url);
    expect(svg).toContain('Modeled estimates (not measured pixels)');
    expect(svg).not.toContain('<circle');
  });

  it('returns 404 for unknown IDs and wrong analysis types', async () => {
    for (const route of ['mask', 'built-up-mask']) {
      expect((await fetch(baseUrl + '/api/change/' + route + '/nonexistent?demo_mode=true')).status).toBe(404);
    }
    const result = await analyze('analyze-sentinel2', firstBbox);
    const wrong = await fetch(baseUrl + '/api/change/built-up-mask/' + result.analysis_id);
    expect(wrong.status).toBe(404);
  });

  it('preserves built-up polygons and leaves missing candidates empty', async () => {
    const first = await analyze('analyze-built-up', firstBbox);
    const second = await analyze('analyze-built-up', secondBbox, 'before-other', 'after-other');
    expect(await mask(first.change_mask_url)).toContain('<polygon points=');
    const empty = await mask(second.change_mask_url);
    expect(empty).toContain('No candidate geometry available');
    expect(empty).not.toMatch(/<circle|<polygon/);
    expect((await fetch(baseUrl + '/api/change/mask/' + first.analysis_id)).status).toBe(404);
  });
});
