export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

/**
 * Runs an Overpass QL query, failing over to a mirror if the primary endpoint is
 * rate-limiting (Overpass returns 429/504 under load fairly regularly).
 */
export async function overpass(query: string, signal: AbortSignal): Promise<OverpassElement[]> {
  let lastError: Error | undefined;

  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: new URLSearchParams({ data: query }),
        signal,
      });
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      const data = (await response.json()) as { elements?: OverpassElement[] };
      return data.elements ?? [];
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error as Error;
    }
  }

  throw lastError ?? new Error('Overpass unavailable');
}

/** Overpass returns ways/relations with a `center`; normalise to a point. */
export function elementPoint(element: OverpassElement): [number, number] | undefined {
  if (element.lon !== undefined && element.lat !== undefined) return [element.lon, element.lat];
  if (element.center) return [element.center.lon, element.center.lat];
  return undefined;
}
