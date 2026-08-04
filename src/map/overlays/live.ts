import type { OverlayDef } from '../overlayTypes';
import { timeAgo } from './helpers';

const USGS_FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson';

interface QuakeProps {
  mag: number;
  place: string;
  time: number;
  url: string;
  tsunami: number;
  felt: number | null;
}

export const earthquakesLayer: OverlayDef = {
  id: 'earthquakes',
  name: 'Earthquakes',
  group: 'Live data',
  icon: '🌋',
  description: 'Every magnitude 2.5+ event from the past week, straight from the USGS feed. Click one for details.',
  attribution:
    '<a href="https://earthquake.usgs.gov" target="_blank" rel="noreferrer">USGS</a>',
  legend: [
    { color: '#fbbf24', label: 'M 2.5–4', shape: 'circle' },
    { color: '#fb923c', label: 'M 4–5', shape: 'circle' },
    { color: '#ef4444', label: 'M 5–6', shape: 'circle' },
    { color: '#7f1d1d', label: 'M 6+', shape: 'circle' },
  ],
  async mount(ctx) {
    ctx.setStatus({ state: 'loading' });

    ctx.addSource('earthquakes', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    // Halo pulses under the strongest recent events so they read at a glance.
    ctx.addLayer(
      {
        id: 'earthquakes-halo',
        type: 'circle',
        source: 'earthquakes',
        filter: ['>=', ['get', 'mag'], 5],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 5, 18, 8, 46],
          'circle-color': '#ef4444',
          'circle-opacity': 0.18,
          'circle-blur': 0.6,
        },
      },
      'points',
    );

    ctx.addLayer(
      {
        id: 'earthquakes-circles',
        type: 'circle',
        source: 'earthquakes',
        paint: {
          // Radius grows with magnitude and with zoom, so events stay clickable.
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2,
            ['interpolate', ['linear'], ['get', 'mag'], 2.5, 2, 8, 12],
            8,
            ['interpolate', ['linear'], ['get', 'mag'], 2.5, 6, 8, 40],
          ],
          'circle-color': [
            'interpolate',
            ['linear'],
            ['get', 'mag'],
            2.5,
            '#fbbf24',
            4,
            '#fb923c',
            5,
            '#ef4444',
            6,
            '#7f1d1d',
          ],
          'circle-opacity': 0.75,
          'circle-stroke-width': 1,
          'circle-stroke-color': 'rgba(255,255,255,0.85)',
        },
      },
      'points',
    );

    const load = async () => {
      try {
        const response = await fetch(USGS_FEED, { signal: ctx.signal });
        if (!response.ok) throw new Error(`USGS ${response.status}`);
        const data = (await response.json()) as GeoJSON.FeatureCollection;
        if (ctx.signal.aborted) return;
        const source = ctx.map.getSource('earthquakes');
        if (source && 'setData' in source) {
          (source as { setData(d: GeoJSON.FeatureCollection): void }).setData(data);
        }
        ctx.setStatus({ state: 'ready', detail: `${data.features.length} events` });
      } catch (error) {
        if (ctx.signal.aborted) return;
        ctx.setStatus({ state: 'error', detail: (error as Error).message });
      }
    };

    ctx.onClick('earthquakes-circles', (event) => {
      const feature = event.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const props = feature.properties as unknown as QuakeProps;
      const [lng, lat, depth] = feature.geometry.coordinates as [number, number, number];

      ctx.hooks.selectPlace({
        id: `quake-${props.time}`,
        name: `M ${props.mag.toFixed(1)} earthquake`,
        subtitle: props.place,
        lngLat: [lng, lat],
        source: 'layer',
        icon: '🌋',
        rows: [
          { label: 'Magnitude', value: props.mag.toFixed(1) },
          { label: 'Depth', value: `${depth.toFixed(1)} km` },
          { label: 'When', value: timeAgo(props.time) },
          ...(props.felt ? [{ label: 'Felt reports', value: String(props.felt) }] : []),
          ...(props.tsunami ? [{ label: 'Tsunami', value: 'Alert issued' }] : []),
        ],
        link: { label: 'USGS event page', href: props.url },
      });
    });

    // The feed updates every minute; five minutes is plenty for a browsing map.
    ctx.every(5 * 60 * 1000, () => void load());
    await load();
  },
};

interface WikiPage {
  pageid: number;
  title: string;
  lat: number;
  lon: number;
  dist: number;
}

export const wikipediaLayer: OverlayDef = {
  id: 'wikipedia',
  name: 'Wikipedia nearby',
  group: 'Reference',
  icon: '📖',
  description: 'Geotagged Wikipedia articles for whatever is on screen. Click a dot to open the article.',
  attribution:
    '<a href="https://www.wikipedia.org" target="_blank" rel="noreferrer">Wikipedia</a>',
  legend: [{ color: '#38bdf8', label: 'Article', shape: 'circle' }],
  mount(ctx) {
    ctx.addSource('wikipedia', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    ctx.addLayer(
      {
        id: 'wikipedia-circles',
        type: 'circle',
        source: 'wikipedia',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 8],
          'circle-color': '#38bdf8',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': 0.95,
        },
      },
      'points',
    );

    let requestId = 0;

    const load = async () => {
      const zoom = ctx.map.getZoom();
      if (zoom < 10) {
        ctx.setStatus({ state: 'idle', detail: 'zoom in' });
        return;
      }
      const id = ++requestId;
      ctx.setStatus({ state: 'loading' });

      const centre = ctx.map.getCenter();
      const bounds = ctx.map.getBounds();
      // Geosearch takes a radius, capped at 10 km by the API.
      const radius = Math.min(
        10000,
        Math.round(centre.distanceTo(bounds.getNorthEast())) || 5000,
      );

      const url =
        `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&list=geosearch` +
        `&gscoord=${centre.lat.toFixed(5)}%7C${centre.lng.toFixed(5)}&gsradius=${radius}&gslimit=200`;

      try {
        const response = await fetch(url, { signal: ctx.signal });
        if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
        const data = (await response.json()) as { query?: { geosearch?: WikiPage[] } };
        if (ctx.signal.aborted || id !== requestId) return;

        const pages = data.query?.geosearch ?? [];
        const source = ctx.map.getSource('wikipedia');
        if (source && 'setData' in source) {
          (source as { setData(d: GeoJSON.FeatureCollection): void }).setData({
            type: 'FeatureCollection',
            features: pages.map((page) => ({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [page.lon, page.lat] },
              properties: { title: page.title, pageid: page.pageid },
            })),
          });
        }
        ctx.setStatus(
          pages.length
            ? { state: 'ready', detail: `${pages.length} articles` }
            : { state: 'empty', detail: 'nothing here' },
        );
      } catch (error) {
        if (ctx.signal.aborted) return;
        ctx.setStatus({ state: 'error', detail: (error as Error).message });
      }
    };

    ctx.onClick('wikipedia-circles', (event) => {
      const feature = event.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const title = feature.properties?.title as string;
      const [lng, lat] = feature.geometry.coordinates as [number, number];
      ctx.hooks.selectPlace({
        id: `wiki-${feature.properties?.pageid}`,
        name: title,
        subtitle: 'Wikipedia article',
        lngLat: [lng, lat],
        source: 'layer',
        icon: '📖',
        link: {
          label: 'Read on Wikipedia',
          href: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        },
      });
    });

    ctx.onIdle(() => void load());
    void load();
  },
};
