import type { LayerSlot, OverlayContext } from '../overlayTypes';

export const OSM_ATTRIB =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>';

export const NASA_ATTRIB =
  'NASA <a href="https://worldview.earthdata.nasa.gov" target="_blank" rel="noreferrer">EOSDIS GIBS</a>';

export interface RasterOptions {
  id: string;
  tiles: string[];
  attribution: string;
  opacity?: number;
  minzoom?: number;
  /** Highest zoom the provider actually serves; MapLibre overzooms past it. */
  maxzoom?: number;
  tileSize?: number;
  slot?: LayerSlot;
  /** Multiplies raster brightness — handy for keeping imagery overlays readable. */
  saturation?: number;
}

/** Adds a raster source + layer pair sharing one id. */
export function addRaster(ctx: OverlayContext, options: RasterOptions): void {
  ctx.addSource(options.id, {
    type: 'raster',
    tiles: options.tiles,
    tileSize: options.tileSize ?? 256,
    minzoom: options.minzoom ?? 0,
    maxzoom: options.maxzoom ?? 19,
    attribution: options.attribution,
  });
  ctx.addLayer(
    {
      id: options.id,
      type: 'raster',
      source: options.id,
      paint: {
        'raster-opacity': options.opacity ?? ctx.opacity,
        'raster-fade-duration': 150,
        ...(options.saturation === undefined ? {} : { 'raster-saturation': options.saturation }),
      },
    },
    options.slot ?? 'imagery',
  );
}

/**
 * NASA GIBS is served both as WMTS (fixed tile pyramids per product) and WMS.
 * We use WMS: it accepts any bbox at any zoom, so a product's tile-matrix depth
 * can't silently mismatch our zoom levels, and adding a layer only requires
 * getting its identifier right.
 *
 * @see https://nasa-gibs.github.io/gibs-api-docs/access-basics/
 */
export function gibsWms(layer: string, options: { date?: string; format?: 'png' | 'jpeg' }): string {
  const format = options.format ?? 'png';
  const params = [
    'SERVICE=WMS',
    'VERSION=1.1.1',
    'REQUEST=GetMap',
    `LAYERS=${encodeURIComponent(layer)}`,
    `FORMAT=${encodeURIComponent(`image/${format}`)}`,
    `TRANSPARENT=${format === 'png' ? 'TRUE' : 'FALSE'}`,
    'SRS=EPSG:3857',
    'WIDTH=512',
    'HEIGHT=512',
    ...(options.date ? [`TIME=${options.date}`] : []),
    // Must be appended raw — MapLibre substitutes the braces itself.
    'BBOX={bbox-epsg-3857}',
  ];
  return `https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?${params.join('&')}`;
}

/** YYYY-MM-DD for `daysAgo` days before today, in UTC. */
export function utcDate(daysAgo = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function formatDistance(metres: number, imperial = false): string {
  if (imperial) {
    const feet = metres * 3.28084;
    if (feet < 1000) return `${Math.round(feet)} ft`;
    return `${(metres / 1609.344).toFixed(metres < 16093 ? 1 : 0)} mi`;
  }
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours < 24) return rem ? `${hours} hr ${rem} min` : `${hours} hr`;
  const days = Math.floor(hours / 24);
  return `${days} d ${hours % 24} hr`;
}

export function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
