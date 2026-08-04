import type { LngLat, PlaceDetails } from '../types';

interface NominatimPlace {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
  class?: string;
  addresstype?: string;
  boundingbox?: [string, string, string, string];
  address?: Record<string, string>;
}

const BASE = 'https://nominatim.openstreetmap.org';

/** Nominatim asks for a descriptive referrer/UA; browsers set those for us. */
const COMMON = 'format=jsonv2&addressdetails=1';

function toPlace(raw: NominatimPlace, source: PlaceDetails['source']): PlaceDetails {
  const parts = raw.display_name.split(', ');
  const name = raw.name || parts[0];
  const bbox = raw.boundingbox
    ? ([
        Number(raw.boundingbox[2]),
        Number(raw.boundingbox[0]),
        Number(raw.boundingbox[3]),
        Number(raw.boundingbox[1]),
      ] as [number, number, number, number])
    : undefined;

  return {
    id: `osm-${raw.place_id}`,
    name,
    subtitle: parts.slice(name === parts[0] ? 1 : 0).join(', '),
    lngLat: [Number(raw.lon), Number(raw.lat)],
    source,
    icon: glyphFor(raw.class, raw.type),
    rows: [
      ...(raw.addresstype ? [{ label: 'Type', value: prettify(raw.type ?? raw.addresstype) }] : []),
      { label: 'Coordinates', value: `${Number(raw.lat).toFixed(5)}, ${Number(raw.lon).toFixed(5)}` },
    ],
    bbox,
  };
}

export async function geocode(query: string, signal: AbortSignal, viewbox?: string): Promise<PlaceDetails[]> {
  const url = `${BASE}/search?${COMMON}&limit=6&q=${encodeURIComponent(query)}${
    viewbox ? `&viewbox=${viewbox}&bounded=0` : ''
  }`;
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Search failed (${response.status})`);
  const results = (await response.json()) as NominatimPlace[];
  return results.map((raw) => toPlace(raw, 'search'));
}

export async function reverseGeocode(lngLat: LngLat, zoom: number, signal: AbortSignal): Promise<PlaceDetails> {
  const url = `${BASE}/reverse?${COMMON}&lon=${lngLat[0]}&lat=${lngLat[1]}&zoom=${Math.min(
    18,
    Math.round(zoom),
  )}`;
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Lookup failed (${response.status})`);
  const raw = (await response.json()) as NominatimPlace & { error?: string };

  if (!raw || raw.error) {
    return {
      id: `pin-${lngLat.join(',')}`,
      name: 'Dropped pin',
      subtitle: 'No address found here',
      lngLat,
      source: 'reverse',
      icon: '📍',
      rows: [{ label: 'Coordinates', value: `${lngLat[1].toFixed(5)}, ${lngLat[0].toFixed(5)}` }],
    };
  }

  const place = toPlace(raw, 'reverse');
  // Keep the clicked point, not the centroid of whatever feature matched.
  return { ...place, lngLat };
}

function prettify(value: string): string {
  return value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function glyphFor(cls?: string, type?: string): string {
  if (type === 'city' || type === 'town' || type === 'village') return '🏙️';
  if (cls === 'amenity' && type === 'restaurant') return '🍽️';
  if (cls === 'amenity' && type === 'cafe') return '☕';
  if (cls === 'natural') return '🏞️';
  if (cls === 'waterway' || type === 'water') return '💧';
  if (cls === 'aeroway') return '✈️';
  if (cls === 'railway') return '🚉';
  if (cls === 'tourism') return '🎟️';
  if (cls === 'shop') return '🛍️';
  if (cls === 'boundary' || cls === 'place') return '📍';
  return '📍';
}
