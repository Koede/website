import type { LngLat } from '../types';
import { overpass, elementPoint } from './overpass';

export interface Campsite {
  id: string;
  name: string;
  lngLat: LngLat;
  tags: Record<string, string>;
}

/**
 * Every `tourism=camp_site` in view, nodes and ways alike (ways get a synthetic
 * centre point from Overpass rather than their full outline — plenty for a pin).
 */
export async function fetchCampsites(
  bounds: [[number, number], [number, number]],
  signal: AbortSignal,
  limit = 400,
): Promise<Campsite[]> {
  const [[west, south], [east, north]] = bounds;
  const bbox = `${south},${west},${north},${east}`;
  const query = `[out:json][timeout:25];
(
  node["tourism"="camp_site"](${bbox});
  way["tourism"="camp_site"](${bbox});
);
out body center ${limit};`;

  const elements = await overpass(query, signal);
  const sites: Campsite[] = [];
  for (const element of elements) {
    const point = elementPoint(element);
    if (!point) continue;
    const tags = element.tags ?? {};
    sites.push({
      id: `${element.type}/${element.id}`,
      name: tags.name || 'Unnamed campsite',
      lngLat: point,
      tags,
    });
  }
  return sites;
}

/**
 * OSM has no single tag for "dispersed" camping, so this reads the closest
 * signals: no fee, first-come no-reservation, or explicitly flagged informal
 * or backcountry. Everything else — booked sites, paid campgrounds, anything
 * untagged — is treated as a developed/reservable site rather than guessed at.
 */
export function isDispersedCampsite(tags: Record<string, string>): boolean {
  return tags.reservation === 'no' || tags.fee === 'no' || tags.informal === 'yes' || tags.backcountry === 'yes';
}
