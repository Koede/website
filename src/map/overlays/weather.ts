import { Marker } from 'maplibre-gl';
import type { OverlayContext, OverlayDef, RadarFrame, RadarHandle } from '../overlayTypes';
import { fetchRainviewer } from '../../services/rainviewer';
import { fetchForecasts, weatherGlyph, type PlaceForecast } from '../../services/openMeteo';
import { fetchPlaces } from '../../services/places';
import type { Units } from '../../store';

/** Imperative handle so the timeline can scrub without remounting the layer. */
export interface TemperatureHandle {
  setHour(hour: number): void;
  setUnits(units: Units): void;
}

const RADAR_FRAME_MS = 500;

function radarLayerId(index: number): string {
  return `rainviewer-frame-${index}`;
}

/**
 * RainViewer publishes ~2h of past radar plus a short nowcast, each frame at its
 * own tile path. We mount every frame as its own hidden raster layer and flip
 * visibility to animate — the browser caches tiles after the first loop, so
 * playback is smooth from then on.
 */
function mountFrames(
  ctx: OverlayContext,
  frames: RadarFrame[],
  opts: { colorScheme: number; smooth: number; snow: number },
): void {
  frames.forEach((frame, index) => {
    const id = radarLayerId(index);
    ctx.addSource(id, {
      type: 'raster',
      tiles: [`${frame.tiles}/256/{z}/{x}/{y}/${opts.colorScheme}/${opts.smooth}_${opts.snow}.png`],
      tileSize: 256,
      maxzoom: 12,
      attribution: '<a href="https://www.rainviewer.com" target="_blank" rel="noreferrer">RainViewer</a>',
    });
    ctx.addLayer(
      {
        id,
        type: 'raster',
        source: id,
        layout: { visibility: index === frames.length - 1 ? 'visible' : 'none' },
        paint: { 'raster-opacity': ctx.opacity, 'raster-fade-duration': 0 },
      },
      'imagery',
    );
  });
}

function animatedRadar(
  kind: 'radar' | 'satellite',
  tileOpts: { colorScheme: number; smooth: number; snow: number },
) {
  return async (ctx: OverlayContext): Promise<void> => {
    ctx.setStatus({ state: 'loading' });
    const frames = await fetchRainviewer(kind, ctx.signal);
    if (ctx.signal.aborted) return;
    if (!frames.length) {
      ctx.setStatus({ state: 'empty', detail: 'no frames' });
      return;
    }

    mountFrames(ctx, frames, tileOpts);

    let index = frames.length - 1;
    // The nowcast frames are the point of the animation, so start at "now".
    const nowIndex = frames.findIndex((f) => f.forecast);
    if (nowIndex > 0) index = nowIndex - 1;

    let playing = true;

    const show = (next: number) => {
      const clamped = ((next % frames.length) + frames.length) % frames.length;
      if (!ctx.map.getLayer(radarLayerId(clamped))) return;
      ctx.map.setLayoutProperty(radarLayerId(index), 'visibility', 'none');
      ctx.map.setLayoutProperty(radarLayerId(clamped), 'visibility', 'visible');
      index = clamped;
      ctx.hooks.setRadarState({ frames, index, playing });
    };

    ctx.every(RADAR_FRAME_MS, () => {
      if (playing) show(index + 1);
    });

    const handle: RadarHandle = {
      setIndex: (next) => {
        playing = false;
        show(next);
      },
      setPlaying: (next) => {
        playing = next;
        ctx.hooks.setRadarState({ frames, index, playing });
      },
    };
    ctx.expose(handle);
    ctx.onCleanup(() => ctx.hooks.setRadarState(null));

    show(index);
    ctx.setStatus({ state: 'ready', detail: `${frames.length} frames` });
  };
}

export const radarLayer: OverlayDef = {
  id: 'radar',
  name: 'Precipitation radar',
  group: 'Weather',
  icon: '🌧️',
  description: 'Animated rain and snow radar for the last two hours plus a 30-minute nowcast.',
  attribution: 'RainViewer',
  adjustableOpacity: true,
  defaultOpacity: 0.75,
  legend: [
    { color: '#6ee7ff', label: 'Light' },
    { color: '#22c55e', label: 'Moderate' },
    { color: '#facc15', label: 'Heavy' },
    { color: '#ef4444', label: 'Intense' },
    { color: '#c084fc', label: 'Hail / mix' },
  ],
  mount: animatedRadar('radar', { colorScheme: 4, smooth: 1, snow: 1 }),
};

export const cloudsLayer: OverlayDef = {
  id: 'clouds',
  name: 'Infrared clouds',
  group: 'Weather',
  icon: '🛰️',
  description: 'Geostationary infrared satellite imagery — cloud tops, day or night.',
  attribution: 'RainViewer',
  adjustableOpacity: true,
  defaultOpacity: 0.6,
  mount: animatedRadar('satellite', { colorScheme: 0, smooth: 0, snow: 0 }),
};

/* ------------------------------------------------------------------ *
 * Temperature chips
 * ------------------------------------------------------------------ */

/** Rough on-screen footprint of a chip, used for collision culling. */
const CHIP_W = 62;
const CHIP_H = 26;

interface Chip {
  marker: Marker;
  element: HTMLElement;
  forecast: PlaceForecast;
  rank: number;
}

function formatTemp(celsius: number, units: Units): string {
  const value = units === 'imperial' ? celsius * 1.8 + 32 : celsius;
  return `${Math.round(value)}°`;
}

/**
 * Temperature above every town label in view.
 *
 * Place locations come from the vector basemap when there is one (the exact
 * points its own labels are drawn at, so the chip lands right above the name)
 * and from Overpass otherwise. Forecasts for every visible town are fetched from
 * Open-Meteo in a single batched request covering three days, so scrubbing the
 * forecast slider only relabels chips instead of refetching.
 */
export const temperatureLayer: OverlayDef = {
  id: 'temperature',
  name: 'Temperatures',
  group: 'Weather',
  icon: '🌡️',
  description: 'Forecast temperature above each town, scrubbable up to 48 hours ahead.',
  attribution: 'Open-Meteo',
  legend: [
    { color: '#4c6ef5', label: 'Freezing', shape: 'swatch' },
    { color: '#22c55e', label: 'Mild', shape: 'swatch' },
    { color: '#f59e0b', label: 'Warm', shape: 'swatch' },
    { color: '#ef4444', label: 'Hot', shape: 'swatch' },
  ],
  mount(ctx: OverlayContext) {
    let chips: Chip[] = [];
    let hour = 0;
    let units: Units = 'metric';
    let requestId = 0;

    const clearChips = () => {
      chips.forEach((chip) => chip.marker.remove());
      chips = [];
    };

    const render = () => {
      for (const chip of chips) {
        const temp = chip.forecast.temperatures[hour];
        const code = chip.forecast.weatherCodes[hour];
        if (temp === undefined) {
          chip.element.style.display = 'none';
          continue;
        }
        chip.element.querySelector('.temp-chip__value')!.textContent = formatTemp(temp, units);
        chip.element.querySelector('.temp-chip__icon')!.textContent = weatherGlyph(code ?? 0);
        chip.element.dataset.band = temperatureBand(temp);
        chip.element.title = `${chip.forecast.name} — ${formatTemp(temp, units)}`;
      }
      cull();
    };

    /**
     * Greedy screen-space collision: keep the most important places, hide any
     * chip whose box would overlap one already kept. Cheap enough to redo on
     * every settle, and it keeps dense regions readable at low zoom.
     */
    const cull = () => {
      const kept: { x: number; y: number }[] = [];
      const ordered = [...chips].sort((a, b) => b.rank - a.rank);
      for (const chip of ordered) {
        if (chip.element.style.display === 'none' && !chip.forecast.temperatures[hour]) continue;
        const point = ctx.map.project(chip.forecast.lngLat);
        const clash = kept.some((k) => Math.abs(k.x - point.x) < CHIP_W && Math.abs(k.y - point.y) < CHIP_H);
        chip.element.style.display = clash ? 'none' : '';
        if (!clash) kept.push({ x: point.x, y: point.y });
      }
    };

    const refresh = async () => {
      const zoom = ctx.map.getZoom();
      if (zoom < 4) {
        clearChips();
        ctx.setStatus({ state: 'idle', detail: 'zoom in' });
        return;
      }

      const id = ++requestId;
      ctx.setStatus({ state: 'loading' });
      try {
        const bounds = ctx.map.getBounds();
        const places = await fetchPlaces({
          map: ctx.map,
          vectorSource: ctx.basemap.vector ? 'openmaptiles' : undefined,
          bounds: bounds.toArray(),
          zoom,
          limit: zoom < 7 ? 24 : zoom < 10 ? 40 : 60,
          signal: ctx.signal,
        });
        if (ctx.signal.aborted || id !== requestId) return;
        if (!places.length) {
          clearChips();
          ctx.setStatus({ state: 'empty', detail: 'no towns here' });
          return;
        }

        const forecasts = await fetchForecasts(places, ctx.signal);
        if (ctx.signal.aborted || id !== requestId) return;

        clearChips();
        chips = forecasts.map((forecast) => {
          const element = document.createElement('div');
          element.className = 'temp-chip';
          element.innerHTML = '<span class="temp-chip__icon"></span><span class="temp-chip__value"></span>';
          const marker = new Marker({ element, anchor: 'bottom', offset: [0, -18] })
            .setLngLat(forecast.lngLat)
            .addTo(ctx.map);
          return { marker, element, forecast, rank: forecast.rank };
        });
        render();
        ctx.setStatus({ state: 'ready', detail: `${chips.length} towns` });
      } catch (error) {
        if (ctx.signal.aborted) return;
        ctx.setStatus({ state: 'error', detail: (error as Error).message });
      }
    };

    const handle: TemperatureHandle = {
      setHour: (next) => {
        hour = next;
        render();
      },
      setUnits: (next) => {
        units = next;
        render();
      },
    };
    ctx.expose(handle);

    ctx.onIdle(() => void refresh());
    ctx.map.on('moveend', cull);
    ctx.onCleanup(() => {
      ctx.map.off('moveend', cull);
      clearChips();
    });

    void refresh();
  },
};

function temperatureBand(celsius: number): string {
  if (celsius <= 0) return 'freezing';
  if (celsius <= 10) return 'cold';
  if (celsius <= 20) return 'mild';
  if (celsius <= 30) return 'warm';
  return 'hot';
}

