import type { RadarFrame } from '../map/overlayTypes';

interface RainviewerFrame {
  time: number;
  path: string;
}

interface RainviewerIndex {
  host: string;
  radar?: { past?: RainviewerFrame[]; nowcast?: RainviewerFrame[] };
  satellite?: { infrared?: RainviewerFrame[] };
}

const INDEX_URL = 'https://api.rainviewer.com/public/weather-maps.json';

/**
 * RainViewer's index lists every available frame with its own tile path; the
 * host is returned alongside so the paths can be resolved. Free, no key.
 */
export async function fetchRainviewer(kind: 'radar' | 'satellite', signal: AbortSignal): Promise<RadarFrame[]> {
  const response = await fetch(INDEX_URL, { signal });
  if (!response.ok) throw new Error(`RainViewer ${response.status}`);
  const data = (await response.json()) as RainviewerIndex;

  const past = (kind === 'radar' ? data.radar?.past : data.satellite?.infrared) ?? [];
  const nowcast = kind === 'radar' ? (data.radar?.nowcast ?? []) : [];

  return [
    ...past.map((frame) => ({ time: frame.time, tiles: data.host + frame.path, forecast: false })),
    ...nowcast.map((frame) => ({ time: frame.time, tiles: data.host + frame.path, forecast: true })),
  ];
}
