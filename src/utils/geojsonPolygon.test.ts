import { describe, expect, it } from 'vitest';
import { isValidGeoJsonPolygon } from './geojsonPolygon';

const ring = [[0, 0], [1, 0], [0, 1], [0, 0]];

describe('isValidGeoJsonPolygon', () => {
  it('accepts a closed polygon with finite coordinates', () => {
    expect(isValidGeoJsonPolygon({ type: 'Polygon', coordinates: [ring] })).toBe(true);
    expect(isValidGeoJsonPolygon({ type: 'Polygon', coordinates: [[[-180, -90], [180, -90], [180, 90], [-180, -90]]] })).toBe(true);
  });

  it.each([
    null, {}, { type: 'LineString', coordinates: [ring] },
    { type: 'Polygon', coordinates: [] },
    { type: 'Polygon', coordinates: [[...ring.slice(0, 3)]] },
    { type: 'Polygon', coordinates: [[...ring.slice(0, 3), [1, 1]]] },
    { type: 'Polygon', coordinates: [[['1', '18'], ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [[{ lon: 0, lat: 0 }, ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [[[NaN, 0], ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [[[Infinity, 0], ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [[[181, 0], ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [[[0, -91], ...ring.slice(1)]] },
    { type: 'Polygon', coordinates: [ring, []] },
  ])('rejects malformed polygons: %j', (polygon) => {
    expect(isValidGeoJsonPolygon(polygon)).toBe(false);
  });
});
