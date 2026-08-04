import type { BasemapId } from './map/basemaps';
import { BASEMAPS } from './map/basemaps';
import { OVERLAYS } from './map/overlays';
import type { OverlayId } from './map/overlayTypes';
import type { View } from './store';

export interface UrlState {
  view?: View;
  basemap?: BasemapId;
  overlays?: OverlayId[];
}

/**
 * Shareable state lives in the hash, in the same `#map=zoom/lat/lng` shape
 * OpenStreetMap uses, so links stay readable.
 */
export function readUrl(): UrlState {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return {};
  const params = new URLSearchParams(hash);
  const state: UrlState = {};

  const map = params.get('map');
  if (map) {
    const [zoom, lat, lng, bearing, pitch] = map.split('/').map(Number);
    if ([zoom, lat, lng].every((n) => Number.isFinite(n))) {
      state.view = {
        zoom,
        center: [lng, lat],
        bearing: Number.isFinite(bearing) ? bearing : 0,
        pitch: Number.isFinite(pitch) ? pitch : 0,
      };
    }
  }

  const base = params.get('base');
  if (base && BASEMAPS.some((b) => b.id === base)) state.basemap = base as BasemapId;

  const layers = params.get('layers');
  if (layers !== null) {
    const known = new Set(OVERLAYS.map((o) => o.id as string));
    state.overlays = layers
      .split(',')
      .filter((id) => known.has(id)) as OverlayId[];
  }

  return state;
}

export function writeUrl(state: Required<UrlState>): void {
  const { view, basemap, overlays } = state;
  const params = new URLSearchParams();
  params.set(
    'map',
    [
      view.zoom.toFixed(2),
      view.center[1].toFixed(5),
      view.center[0].toFixed(5),
      ...(view.bearing || view.pitch ? [view.bearing.toFixed(0), view.pitch.toFixed(0)] : []),
    ].join('/'),
  );
  params.set('base', basemap);
  if (overlays.length) params.set('layers', overlays.join(','));

  const hash = `#${decodeURIComponent(params.toString())}`;
  if (hash !== window.location.hash) {
    window.history.replaceState(null, '', hash);
  }
}
