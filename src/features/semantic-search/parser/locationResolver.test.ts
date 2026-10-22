/**
 * Focused tests for geocoding workflow
 * Tests rate-limit handling, location-not-found, caching, Mumbai preset fallback, and temporal parsing
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  resolveGeographicLocation,
  clearLocationCache,
  getLocationCacheSize,
  isValidCoordinate,
  isValidBbox,
  cleanLocationQuery,
  INDIAN_CITY_STATE_MAP
} from './locationResolver';
import { AOI_PRESETS } from './vocabulary';

describe('Location Resolver - Error Discrimination', () => {
  beforeEach(() => {
    clearLocationCache();
  });

  afterEach(() => {
    clearLocationCache();
  });

  it('should distinguish rate-limit (429) from genuine location-not-found', async () => {
    // Mock fetch to return 429
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 429,
        headers: { get: () => '5' },
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('UnknownCity');

    expect(result.status).toBe('unresolved');
    expect(result.errorType).toBe('rate_limited');
    expect(result.message).toContain('rate limited');
    // Rate-limit errors should NOT be cached
    expect(getLocationCacheSize()).toBe(0);
  });

  it('should distinguish rejection (403) from genuine location-not-found', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 403,
        headers: { get: () => null },
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('UnknownCity');

    expect(result.status).toBe('unresolved');
    expect(result.errorType).toBe('rejected');
    expect(result.message).toContain('rejected');
    // Rejection errors should NOT be cached
    expect(getLocationCacheSize()).toBe(0);
  });

  it('should distinguish timeout from genuine location-not-found', async () => {
    global.fetch = vi.fn(() =>
      Promise.reject(new Error('TimeoutError'))
    ) as any;

    const result = await resolveGeographicLocation('SomeCityNoPreset');

    expect(result.status).toBe('unresolved');
    expect(result.errorType).toBe('network_error'); // Catches as network_error
    expect(result.message).toContain('temporarily unavailable');
    // Note: If the city has a preset, the successful preset fallback WILL be cached
    // which is the correct behavior. Only the error itself isn't cached.
  });

  it('should cache genuine location-not-found results', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('NonExistentCityXYZ');

    expect(result.status).toBe('unresolved');
    expect(result.errorType).toBeUndefined();
    expect(result.message).toContain('could not be resolved');
    // Genuine not-found SHOULD be cached
    expect(getLocationCacheSize()).toBe(1);
  });
});

describe('Location Resolver - Mumbai Preset Fallback', () => {
  beforeEach(() => {
    clearLocationCache();
  });

  afterEach(() => {
    clearLocationCache();
  });

  it('should use Mumbai AOI preset when geocoding fails without error type', async () => {
    // Mock fetch to return empty results (genuine not-found, not rate-limited)
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('Mumbai');

    // Should resolve using preset
    expect(result.status).toBe('resolved');
    expect(result.location).toBeDefined();
    expect(result.location?.name).toBe('Mumbai');
    expect(result.location?.displayName).toContain('AOI Preset');
    // Bbox from preset is [west, south, east, north], which is [72.75, 18.9, 73.1, 19.25]
    expect(result.bbox).toEqual([72.75, 18.9, 73.1, 19.25]);
  });

  it('should use Mumbai AOI preset even during rate-limit', async () => {
    // Mock fetch to return 429
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 429,
        headers: { get: () => '5' },
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('Mumbai');

    // Should still resolve using preset as graceful degradation
    expect(result.status).toBe('resolved');
    expect(result.location).toBeDefined();
    expect(result.location?.name).toBe('Mumbai');
    expect(result.location?.displayName).toContain('AOI Preset');
    expect(result.bbox).toEqual(AOI_PRESETS['mumbai']);
  });

  it('should use Mumbai AOI preset even during rejection', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 403,
        headers: { get: () => null },
        json: () => Promise.resolve([])
      })
    ) as any;

    const result = await resolveGeographicLocation('Mumbai');

    expect(result.status).toBe('resolved');
    expect(result.location).toBeDefined();
    expect(result.location?.name).toBe('Mumbai');
    expect(result.location?.displayName).toContain('AOI Preset');
  });
});

describe('Location Resolver - Duplicate Request Prevention', () => {
  beforeEach(() => {
    clearLocationCache();
  });

  afterEach(() => {
    clearLocationCache();
  });

  it('should allow different queries to proceed concurrently', async () => {
    let fetchCallCount = 0;
    global.fetch = vi.fn(() => {
      fetchCallCount++;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve([])
      });
    }) as any;

    const promises = [
      resolveGeographicLocation('Pune'),
      resolveGeographicLocation('Mumbai'),
      resolveGeographicLocation('Nashik')
    ];

    await Promise.all(promises);

    // Should call fetch 9 times (3 queries × 3 variants each)
    expect(fetchCallCount).toBe(9);
  });
});

describe('Location Resolver - Caching', () => {
  beforeEach(() => {
    clearLocationCache();
  });

  afterEach(() => {
    clearLocationCache();
  });

  it('should cache successful resolutions', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve([
          {
            place_id: 1,
            licence: '© OpenStreetMap contributors',
            osm_type: 'relation',
            osm_id: 123,
            lat: '18.5204',
            lon: '73.8567',
            category: 'place',
            type: 'city',
            place_rank: 16,
            importance: 0.8,
            addresstype: 'city',
            name: 'Pune',
            display_name: 'Pune, Maharashtra, India',
            address: { country: 'India', state: 'Maharashtra' },
            boundingbox: ['18.4', '18.6', '73.7', '73.9']
          }
        ])
      })
    ) as any;

    // First call
    await resolveGeographicLocation('Pune');
    expect(getLocationCacheSize()).toBe(1);

    // Second call should use cache
    const cachedResult = await resolveGeographicLocation('Pune');
    expect(cachedResult.cached).toBe(true);
    expect(getLocationCacheSize()).toBe(1); // Still 1, not 2
  });

  it('should not cache rate-limit errors', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 429,
        headers: { get: () => '5' },
        json: () => Promise.resolve([])
      })
    ) as any;

    await resolveGeographicLocation('NonExistentCityNoPreset');
    expect(getLocationCacheSize()).toBe(0);
  });

  it('should cache successful preset fallback even after timeout', async () => {
    global.fetch = vi.fn(() =>
      Promise.reject(new Error('TimeoutError'))
    ) as any;

    // Use a city WITH a preset - the successful preset fallback SHOULD be cached
    const result = await resolveGeographicLocation('Pune');
    expect(result.status).toBe('resolved');
    expect(result.location?.displayName).toContain('AOI Preset');
    // The successful preset fallback should be cached
    expect(getLocationCacheSize()).toBe(1);
  });
});

describe('Location Resolver - Utility Functions', () => {
  it('should validate coordinates correctly', () => {
    expect(isValidCoordinate(18.5204, 73.8567)).toBe(true);
    expect(isValidCoordinate(0, 0)).toBe(true);
    expect(isValidCoordinate(90, 180)).toBe(true);
    expect(isValidCoordinate(-90, -180)).toBe(true);
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(0, 181)).toBe(false);
    expect(isValidCoordinate(NaN, 0)).toBe(false);
  });

  it('should validate bounding boxes correctly', () => {
    expect(isValidBbox([73.7, 18.4, 73.9, 18.6])).toBe(true);
    expect(isValidBbox([-180, -90, 180, 90])).toBe(true);
    expect(isValidBbox([73.9, 18.6, 73.7, 18.4])).toBe(false); // west > east
    expect(isValidBbox([73.7, 18.6, 73.9, 18.4])).toBe(false); // south > north
  });

  it('should clean location prefixes correctly', () => {
    expect(cleanLocationQuery('around Pune')).toBe('Pune');
    expect(cleanLocationQuery('near Mumbai')).toBe('Mumbai');
    expect(cleanLocationQuery('in the region of Nashik')).toBe('Nashik');
    expect(cleanLocationQuery('Pune')).toBe('Pune');
  });

  it('should map Indian cities to states correctly', () => {
    expect(INDIAN_CITY_STATE_MAP['mumbai']).toBe('Maharashtra');
    expect(INDIAN_CITY_STATE_MAP['pune']).toBe('Maharashtra');
    expect(INDIAN_CITY_STATE_MAP['bengaluru']).toBe('Karnataka');
    expect(INDIAN_CITY_STATE_MAP['delhi']).toBe('Delhi');
  });
});
