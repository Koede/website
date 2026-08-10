import type { OverlayDef, OverlayGroup, OverlayId } from '../overlayTypes';
import { radarLayer, cloudsLayer, temperatureLayer } from './weather';
import {
  firesViirsLayer,
  firesModisLayer,
  smokeAerosolLayer,
  smokeAodLayer,
  goesLayer,
  trueColorLayer,
} from './fire';
import { campingDispersedLayer, campingDevelopedLayer } from './camping';
import { hillshadeLayer, terrain3dLayer, labelsLayer } from './terrain';

export const OVERLAYS: OverlayDef[] = [
  temperatureLayer,
  radarLayer,
  cloudsLayer,
  firesViirsLayer,
  firesModisLayer,
  smokeAerosolLayer,
  smokeAodLayer,
  goesLayer,
  trueColorLayer,
  campingDispersedLayer,
  campingDevelopedLayer,
  labelsLayer,
  hillshadeLayer,
  terrain3dLayer,
];

export const OVERLAY_GROUPS: OverlayGroup[] = ['Weather', 'Fire & smoke', 'Camping', 'Satellite', 'Terrain'];

const BY_ID = new Map<OverlayId, OverlayDef>(OVERLAYS.map((o) => [o.id, o]));

export function getOverlay(id: OverlayId): OverlayDef | undefined {
  return BY_ID.get(id);
}

export function overlaysInGroup(group: OverlayGroup): OverlayDef[] {
  return OVERLAYS.filter((o) => o.group === group);
}

export function defaultOpacities(): Record<string, number> {
  return Object.fromEntries(OVERLAYS.map((o) => [o.id, o.defaultOpacity ?? 1]));
}

/** Layers switched on for a first-time visitor — the weather map's default face. */
export const DEFAULT_OVERLAYS: OverlayId[] = ['temperature', 'radar'];
