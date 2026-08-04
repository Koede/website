import type { Map as MapLibreMap } from 'maplibre-gl';
import type { LngLat } from '../types';
import { overpass } from './overpass';

export interface Place {
  name: string;
  lngLat: LngLat;
  /** Higher is more important; drives collision priority. */
  rank: number;
}

/** OpenMapTiles place classes worth labelling, most important first. */
const CLASS_WEIGHT: Record<string, number> = {
  city: 100,
  town: 70,
  village: 45,
  hamlet: 25,
  suburb: 20,
};

interface FetchPlacesOptions {
  map: MapLibreMap;
  /** Vector source id to read place points from, when the basemap has one. */
  vectorSource?: string;
  bounds: [[number, number], [number, number]];
  zoom: number;
  limit: number;
  signal: AbortSignal;
}

/**
 * Finds the towns currently on screen.
 *
 * Vector basemaps already carry a `place` layer — reading it gives us the exact
 * points the basemap draws its own labels at (so a chip anchored there lands
 * directly above the name) with no network round-trip. Raster basemaps have no
 * such data, so we fall back to Overpass.
 */
export async function fetchPlaces(options: FetchPlacesOptions): Promise<Place[]> {
  const fromVector = options.vectorSource ? queryVectorPlaces(options) : [];
  const places = fromVector.length ? fromVector : await queryOverpassPlaces(options);
  return dedupe(places).slice(0, options.limit);
}

function queryVectorPlaces(options: FetchPlacesOptions): Place[] {
  const { map, vectorSource, bounds, zoom } = options;
  if (!vectorSource || !map.getSource(vectorSource)) return [];

  let features;
  try {
    features = map.querySourceFeatures(vectorSource, { sourceLayer: 'place' });
  } catch {
    // Source exists but has no `place` layer (non-OpenMapTiles schema).
    return [];
  }

  const minWeight = zoom < 6 ? 100 : zoom < 8 ? 70 : zoom < 11 ? 45 : 20;
  const [[west, south], [east, north]] = bounds;
  const places: Place[] = [];

  for (const feature of features) {
    if (feature.geometry.type !== 'Point') continue;
    const props = feature.properties ?? {};
    const name = (props.name as string) ?? (props['name:en'] as string);
    if (!name) continue;

    const weight = CLASS_WEIGHT[props.class as string];
    if (weight === undefined || weight < minWeight) continue;

    const [lng, lat] = feature.geometry.coordinates as LngLat;
    if (lng < west || lng > east || lat < south || lat > north) continue;

    // OpenMapTiles `rank` runs 1 (most prominent) upward within a class.
    const rank = weight - Number(props.rank ?? 10);
    places.push({ name, lngLat: [lng, lat], rank });
  }

  return places.sort((a, b) => b.rank - a.rank);
}

async function queryOverpassPlaces(options: FetchPlacesOptions): Promise<Place[]> {
  const { bounds, zoom, limit, signal } = options;
  const [[west, south], [east, north]] = bounds;
  const classes = zoom < 8 ? 'city|town' : 'city|town|village';

  const query = `[out:json][timeout:20];
node["place"~"^(${classes})$"]["name"](${south},${west},${north},${east});
out body ${limit * 2};`;

  const elements = await overpass(query, signal);
  return elements
    .filter((el) => el.type === 'node' && el.lat !== undefined && el.lon !== undefined)
    .map((el) => {
      const tags = el.tags ?? {};
      const population = Number(tags.population ?? 0);
      const weight = CLASS_WEIGHT[tags.place ?? ''] ?? 10;
      return {
        name: tags.name ?? 'Unnamed',
        lngLat: [el.lon!, el.lat!] as LngLat,
        // Population separates same-class towns; log-scaled so it never dominates.
        rank: weight + (population > 0 ? Math.log10(population) * 4 : 0),
      };
    })
    .sort((a, b) => b.rank - a.rank);
}

/** Vector tiles repeat features across tile boundaries; collapse those. */
function dedupe(places: Place[]): Place[] {
  const seen = new Map<string, Place>();
  for (const place of places) {
    const key = `${place.name}@${place.lngLat[0].toFixed(2)},${place.lngLat[1].toFixed(2)}`;
    const existing = seen.get(key);
    if (!existing || existing.rank < place.rank) seen.set(key, place);
  }
  return [...seen.values()].sort((a, b) => b.rank - a.rank);
}
