// Synthetic upstream responses. No requests leave this test process.
globalThis.fetch = async (input, init) => {
  const url = new URL(String(input));
  if (url.hostname === 'catalogue.dataspace.copernicus.eu') {
    const id = /Products\(([^)]+)\)/.exec(url.pathname)?.[1];
    if (!id) return Response.json({});
    return Response.json({
      Id: id,
      Name: id,
      ContentDate: { Start: id.includes('after') ? '2024-08-01T00:00:00Z' : '2024-01-01T00:00:00Z' },
      Attributes: [],
    });
  }
  if (url.hostname === 'raster.invalid') {
    const body = JSON.parse(init.body);
    const first = body.bbox[0] === 73;
    if (url.pathname === '/analyze-change') {
      if (body.before_product_name === 'fallback-before') return new Response(null, { status: 503 });
      return Response.json({
        success: true,
        data_mode: 'real_sentinel2',
        statistics: {
          total_valid_pixels: 100,
          changed_pixels: first ? 20 : 40,
          unchanged_pixels: first ? 80 : 60,
          change_percentage: first ? 0.2 : 0.4,
          before_mean_ndvi: 0.6,
          after_mean_ndvi: first ? 0.5 : 0.8,
        },
        processing_time_ms: 1,
      });
    }
    if (url.pathname === '/analyze-built-up') {
      return Response.json({
        success: true,
        data_mode: 'real_sentinel2',
        metrics: { water_percentage: 0 },
        candidates: first ? [{
          type: 'possible_construction_candidate',
          geometry: { type: 'Polygon', coordinates: [[[73.1, 18.1], [73.2, 18.1], [73.2, 18.2], [73.1, 18.1]]] },
        }] : [],
        processing_time_ms: 1,
      });
    }
  }
  throw new Error('Unexpected upstream request: ' + url.hostname + url.pathname);
};
