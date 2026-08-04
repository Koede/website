import type { OverlayDef } from '../overlayTypes';
import { addRaster, OSM_ATTRIB } from './helpers';

export const transitLayer: OverlayDef = {
  id: 'transit',
  name: 'Public transport',
  group: 'Transport',
  icon: '🚇',
  description: 'ÖPNVKarte — bus, tram, metro and rail routes rendered from OpenStreetMap relations.',
  attribution: `${OSM_ATTRIB}, <a href="https://memomaps.de" target="_blank" rel="noreferrer">ÖPNVKarte</a>`,
  adjustableOpacity: true,
  // These providers render a full map rather than a transparent overlay, so a
  // little transparency lets the basemap underneath keep providing context.
  defaultOpacity: 0.85,
  legend: [
    { color: '#c026d3', label: 'Metro / subway', shape: 'line' },
    { color: '#0284c7', label: 'Rail', shape: 'line' },
    { color: '#16a34a', label: 'Bus / tram', shape: 'line' },
  ],
  mount(ctx) {
    addRaster(ctx, {
      id: 'transit',
      tiles: ['https://tileserver.memomaps.de/tilegen/{z}/{x}/{y}.png'],
      attribution: 'ÖPNVKarte',
      maxzoom: 18,
    });
    ctx.setStatus({ state: 'ready' });
  },
};

export const cyclingLayer: OverlayDef = {
  id: 'cycling',
  name: 'Cycling',
  group: 'Transport',
  icon: '🚲',
  description: 'CyclOSM — cycle routes, surface quality, bike parking and repair stations.',
  attribution: `${OSM_ATTRIB}, <a href="https://www.cyclosm.org" target="_blank" rel="noreferrer">CyclOSM</a>`,
  adjustableOpacity: true,
  defaultOpacity: 0.85,
  legend: [
    { color: '#2563eb', label: 'Cycle track', shape: 'line' },
    { color: '#16a34a', label: 'Lane / shared', shape: 'line' },
    { color: '#a16207', label: 'Unpaved', shape: 'line' },
  ],
  mount(ctx) {
    addRaster(ctx, {
      id: 'cycling',
      tiles: [
        'https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
        'https://b.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
        'https://c.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
      ],
      attribution: 'CyclOSM',
      maxzoom: 18,
    });
    ctx.setStatus({ state: 'ready' });
  },
};

export const railwaysLayer: OverlayDef = {
  id: 'railways',
  name: 'Railways',
  group: 'Transport',
  icon: '🚂',
  description: 'OpenRailwayMap — a genuinely transparent overlay of track, gauge and signalling.',
  attribution: `${OSM_ATTRIB}, <a href="https://www.openrailwaymap.org" target="_blank" rel="noreferrer">OpenRailwayMap</a>`,
  adjustableOpacity: true,
  defaultOpacity: 1,
  mount(ctx) {
    addRaster(ctx, {
      id: 'railways',
      tiles: [
        'https://a.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png',
        'https://b.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png',
        'https://c.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png',
      ],
      attribution: 'OpenRailwayMap',
      maxzoom: 19,
      slot: 'reference',
    });
    ctx.setStatus({ state: 'ready' });
  },
};
