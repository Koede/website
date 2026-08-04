import { config } from 'maplibre-gl';
// `?worker&url` makes Vite bundle the worker together with the shared chunk it
// imports, and hand back the URL of the emitted file.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

/**
 * MapLibre locates its worker with `new URL('./maplibre-gl-worker.mjs',
 * import.meta.url)` evaluated at runtime. A bundler can't see through that, so
 * nothing emits the worker and the request lands on the SPA fallback — which
 * returns index.html, kills the worker, and silently breaks everything that
 * parses geometry off the main thread (GeoJSON layers, vector tiles) while
 * raster tiles carry on working.
 *
 * Pointing WORKER_URL at a properly bundled worker fixes it. Import this module
 * once, before the first Map is constructed.
 */
config.WORKER_URL = workerUrl;
