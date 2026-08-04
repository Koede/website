import type { LngLat, RouteResult, RouteStep, TravelMode } from '../types';

/** The OSRM demo server exposes one profile per path segment. */
const PROFILE: Record<TravelMode, string> = {
  driving: 'driving',
  cycling: 'cycling',
  walking: 'foot',
};

interface OsrmStep {
  distance: number;
  duration: number;
  name: string;
  maneuver: { type: string; modifier?: string; exit?: number };
}

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: GeoJSON.LineString;
  legs: { steps: OsrmStep[] }[];
}

export async function route(
  waypoints: LngLat[],
  mode: TravelMode,
  signal: AbortSignal,
): Promise<RouteResult[]> {
  const coords = waypoints.map((w) => `${w[0].toFixed(6)},${w[1].toFixed(6)}`).join(';');
  const url =
    `https://router.project-osrm.org/route/v1/${PROFILE[mode]}/${coords}` +
    `?overview=full&geometries=geojson&steps=true&alternatives=true`;

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Routing failed (${response.status})`);
  const data = (await response.json()) as { code: string; message?: string; routes?: OsrmRoute[] };

  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(data.code === 'NoRoute' ? 'No route between those points' : (data.message ?? 'No route found'));
  }

  return data.routes.map((raw) => ({
    distance: raw.distance,
    duration: raw.duration,
    geometry: raw.geometry,
    steps: raw.legs.flatMap((leg) => leg.steps.map(toStep)),
  }));
}

function toStep(step: OsrmStep): RouteStep {
  return {
    instruction: describe(step),
    distance: step.distance,
    duration: step.duration,
    name: step.name,
    modifier: step.maneuver.modifier,
    type: step.maneuver.type,
  };
}

/** OSRM returns maneuver primitives, not prose; turn them into instructions. */
function describe(step: OsrmStep): string {
  const { type, modifier, exit } = step.maneuver;
  const road = step.name ? ` onto ${step.name}` : '';
  const onRoad = step.name ? ` on ${step.name}` : '';

  switch (type) {
    case 'depart':
      return `Head out${onRoad}`;
    case 'arrive':
      return modifier ? `Arrive on the ${modifier}` : 'Arrive at your destination';
    case 'roundabout':
    case 'rotary':
      return exit ? `Take exit ${exit} at the roundabout${road}` : `Enter the roundabout${road}`;
    case 'merge':
      return `Merge${modifier ? ` ${modifier}` : ''}${road}`;
    case 'on ramp':
      return `Take the ramp${road}`;
    case 'off ramp':
      return `Take the exit${road}`;
    case 'fork':
      return `Keep ${modifier ?? 'straight'}${road}`;
    case 'continue':
      return `Continue${modifier && modifier !== 'straight' ? ` ${modifier}` : ''}${onRoad}`;
    case 'new name':
      return `Continue${onRoad}`;
    case 'end of road':
      return `Turn ${modifier ?? 'ahead'}${road}`;
    default:
      if (!modifier) return `Continue${onRoad}`;
      if (modifier === 'straight') return `Continue straight${onRoad}`;
      if (modifier === 'uturn') return `Make a U-turn${onRoad}`;
      return `Turn ${modifier}${road}`;
  }
}

/** Arrow glyph for the step list. */
export function stepGlyph(step: RouteStep): string {
  if (step.type === 'depart') return '🚩';
  if (step.type === 'arrive') return '🏁';
  if (step.type === 'roundabout' || step.type === 'rotary') return '🔄';
  switch (step.modifier) {
    case 'left':
    case 'slight left':
      return '↰';
    case 'sharp left':
      return '⬅';
    case 'right':
    case 'slight right':
      return '↱';
    case 'sharp right':
      return '➡';
    case 'uturn':
      return '⤺';
    default:
      return '↑';
  }
}
