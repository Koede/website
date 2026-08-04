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
import { earthquakesLayer, wikipediaLayer } from './live';
import { transitLayer, cyclingLayer, railwaysLayer } from './transport';
import { hillshadeLayer, terrain3dLayer, buildings3dLayer, labelsLayer } from './terrain';

export const OVERLAYS: OverlayDef[] = [
  temperatureLayer,
  radarLayer,
  cloudsLayer,
  firesViirsLayer,
  firesModisLayer,
  smokeAerosolLayer,
  smokeAodLayer,
  goesLayer,
  earthquakesLayer,
  trueColorLayer,
  transitLayer,
  cyclingLayer,
  railwaysLayer,
  hillshadeLayer,
  terrain3dLayer,
  buildings3dLayer,
  labelsLayer,
  wikipediaLayer,
];

export const OVERLAY_GROUPS: OverlayGroup[] = [
  'Weather',
  'Fire & smoke',
  'Live data',
  'Transport',
  'Terrain',
  'Reference',
];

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
