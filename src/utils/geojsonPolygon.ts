/** Validate the coordinate shape before deriving the cache key and OData WKT. */
export function isValidGeoJsonPolygon(value: unknown): value is {
  type: 'Polygon';
  coordinates: [number, number][][];
} {
  if (!value || typeof value !== 'object') return false;
  const polygon = value as { type?: unknown; coordinates?: unknown };
  if (polygon.type !== 'Polygon' || !Array.isArray(polygon.coordinates) || polygon.coordinates.length === 0) {
    return false;
  }
  return polygon.coordinates.every((ring: unknown) => {
    if (!Array.isArray(ring) || ring.length < 4) return false;
    if (!ring.every((point: unknown) =>
      Array.isArray(point) && point.length === 2 &&
      typeof point[0] === 'number' && Number.isFinite(point[0]) && point[0] >= -180 && point[0] <= 180 &&
      typeof point[1] === 'number' && Number.isFinite(point[1]) && point[1] >= -90 && point[1] <= 90
    )) return false;
    const first = ring[0];
    const last = ring[ring.length - 1];
    return first[0] === last[0] && first[1] === last[1];
  });
}
