import type { LngLat } from '../types';
import type { Place } from './places';

export interface PlaceForecast {
  name: string;
  lngLat: LngLat;
  rank: number;
  /** Index 0 is the current hour; one entry per hour going forward. */
  temperatures: (number | undefined)[];
  weatherCodes: (number | undefined)[];
}

interface OpenMeteoResult {
  latitude: number;
  longitude: number;
  hourly?: {
    time: string[];
    temperature_2m: (number | null)[];
    weather_code: (number | null)[];
  };
}

/** Open-Meteo caps how many coordinates one request may carry. */
const MAX_BATCH = 60;

export const FORECAST_HOURS = 48;

/**
 * One batched request covers every visible town for three days, so scrubbing the
 * forecast slider is a relabel rather than a refetch. Free, no key, CORS-open.
 */
export async function fetchForecasts(places: Place[], signal: AbortSignal): Promise<PlaceForecast[]> {
  const batch = places.slice(0, MAX_BATCH);
  if (!batch.length) return [];

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', batch.map((p) => p.lngLat[1].toFixed(4)).join(','));
  url.searchParams.set('longitude', batch.map((p) => p.lngLat[0].toFixed(4)).join(','));
  url.searchParams.set('hourly', 'temperature_2m,weather_code');
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'UTC');

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
  const payload = (await response.json()) as OpenMeteoResult | OpenMeteoResult[];
  // A single coordinate returns an object, several return an array.
  const results = Array.isArray(payload) ? payload : [payload];

  // Hourly series start at 00:00 UTC today; trim so index 0 means "this hour".
  const nowIso = new Date().toISOString().slice(0, 13);

  return batch.flatMap((place, index) => {
    const hourly = results[index]?.hourly;
    if (!hourly) return [];
    let start = hourly.time.findIndex((t) => t.slice(0, 13) >= nowIso);
    if (start < 0) start = 0;
    return [
      {
        name: place.name,
        lngLat: place.lngLat,
        rank: place.rank,
        temperatures: hourly.temperature_2m
          .slice(start, start + FORECAST_HOURS + 1)
          .map((v) => v ?? undefined),
        weatherCodes: hourly.weather_code.slice(start, start + FORECAST_HOURS + 1).map((v) => v ?? undefined),
      },
    ];
  });
}

/** WMO weather interpretation codes → a glyph, as used on weather maps. */
export function weatherGlyph(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code <= 48) return '🌫️';
  if (code <= 57) return '🌦️';
  if (code <= 67) return '🌧️';
  if (code <= 77) return '🌨️';
  if (code <= 82) return '🌦️';
  if (code <= 86) return '🌨️';
  return '⛈️';
}

export function describeWeather(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  if (code <= 86) return 'Snow showers';
  return 'Thunderstorm';
}
