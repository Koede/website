import type { OverlayDef } from '../overlayTypes';
import { addRaster, gibsWms, NASA_ATTRIB } from './helpers';

/**
 * NASA GIBS product identifiers. Kept together so a product that gets retired or
 * renamed upstream can be swapped in one place — the layer machinery around them
 * doesn't care which product it is drawing.
 *
 * Browse the catalogue at https://worldview.earthdata.nasa.gov.
 */
export const GIBS = {
  /** VIIRS 375 m active fire detections, both platforms composited. */
  firesViirs: 'VIIRS_NOAA20_Thermal_Anomalies_375m_All,VIIRS_SNPP_Thermal_Anomalies_375m_All',
  /** MODIS 1 km thermal anomalies — coarser, but a longer record. */
  firesModis: 'MODIS_Combined_Thermal_Anomalies_All',
  /** UV aerosol index: strongly positive over smoke and dust plumes. */
  aerosolIndex: 'OMPS_Aerosol_Index_PyroCumuloNimbus',
  /** Aerosol optical depth: how much haze is in the column. */
  aod: 'MODIS_Combined_Value_Added_AOD',
  /** Near-real-time full-disc composite; smoke plumes are visible directly. */
  goesEast: 'GOES-East_ABI_GeoColor',
  trueColor: 'VIIRS_SNPP_CorrectedReflectance_TrueColor',
} as const;

export const firesViirsLayer: OverlayDef = {
  id: 'fires-viirs',
  name: 'Active fires (VIIRS)',
  group: 'Fire & smoke',
  icon: '🔥',
  description:
    '375 m thermal anomaly detections from VIIRS on NOAA-20 and Suomi NPP — the highest-resolution global fire product.',
  attribution: NASA_ATTRIB,
  dated: true,
  adjustableOpacity: true,
  defaultOpacity: 1,
  legend: [{ color: '#ff3b30', label: 'Fire detection', shape: 'circle' }],
  mount(ctx) {
    addRaster(ctx, {
      id: 'fires-viirs',
      tiles: [gibsWms(GIBS.firesViirs, { date: ctx.date })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 12,
      slot: 'reference',
    });
    ctx.setStatus({ state: 'ready', detail: ctx.date });
  },
};

export const firesModisLayer: OverlayDef = {
  id: 'fires-modis',
  name: 'Active fires (MODIS)',
  group: 'Fire & smoke',
  icon: '🛑',
  description: '1 km thermal anomalies from Terra and Aqua, useful as a cross-check on VIIRS.',
  attribution: NASA_ATTRIB,
  dated: true,
  adjustableOpacity: true,
  defaultOpacity: 1,
  legend: [{ color: '#ff9500', label: 'Fire detection', shape: 'circle' }],
  mount(ctx) {
    addRaster(ctx, {
      id: 'fires-modis',
      tiles: [gibsWms(GIBS.firesModis, { date: ctx.date })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 10,
      slot: 'reference',
    });
    ctx.setStatus({ state: 'ready', detail: ctx.date });
  },
};

export const smokeAerosolLayer: OverlayDef = {
  id: 'smoke-aerosol',
  name: 'Smoke plumes',
  group: 'Fire & smoke',
  icon: '💨',
  description:
    'UV aerosol index from OMPS. It responds to light-absorbing particles, so wildfire smoke and blowing dust stand out even over cloud.',
  attribution: NASA_ATTRIB,
  dated: true,
  adjustableOpacity: true,
  defaultOpacity: 0.75,
  legend: [
    { color: '#fde68a', label: 'Thin' },
    { color: '#fb923c', label: 'Moderate' },
    { color: '#dc2626', label: 'Dense' },
  ],
  mount(ctx) {
    addRaster(ctx, {
      id: 'smoke-aerosol',
      tiles: [gibsWms(GIBS.aerosolIndex, { date: ctx.date })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 8,
    });
    ctx.setStatus({ state: 'ready', detail: ctx.date });
  },
};

export const smokeAodLayer: OverlayDef = {
  id: 'smoke-aod',
  name: 'Haze & aerosol depth',
  group: 'Fire & smoke',
  icon: '🌫️',
  description: 'MODIS aerosol optical depth — total particulate load in the air column, including smoke haze.',
  attribution: NASA_ATTRIB,
  dated: true,
  adjustableOpacity: true,
  defaultOpacity: 0.65,
  legend: [
    { color: '#bfdbfe', label: 'Clear' },
    { color: '#a3e635', label: 'Hazy' },
    { color: '#f97316', label: 'Thick' },
    { color: '#7f1d1d', label: 'Extreme' },
  ],
  mount(ctx) {
    addRaster(ctx, {
      id: 'smoke-aod',
      tiles: [gibsWms(GIBS.aod, { date: ctx.date })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 8,
    });
    ctx.setStatus({ state: 'ready', detail: ctx.date });
  },
};

export const goesLayer: OverlayDef = {
  id: 'goes-geocolor',
  name: 'GOES GeoColor (live)',
  group: 'Fire & smoke',
  icon: '🌎',
  description:
    'Near-real-time GOES-East composite, refreshed every few minutes. Smoke plumes and pyrocumulus read directly off the imagery.',
  attribution: NASA_ATTRIB,
  adjustableOpacity: true,
  defaultOpacity: 0.9,
  mount(ctx) {
    // No TIME parameter: GIBS then serves the most recent available scan.
    addRaster(ctx, {
      id: 'goes-geocolor',
      tiles: [gibsWms(GIBS.goesEast, { format: 'jpeg' })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 8,
    });
    // Nudge the source every 10 minutes so a long-lived tab keeps up.
    ctx.every(10 * 60 * 1000, () => {
      const source = ctx.map.getSource('goes-geocolor');
      if (source && 'setTiles' in source) {
        (source as { setTiles(tiles: string[]): void }).setTiles([
          `${gibsWms(GIBS.goesEast, { format: 'jpeg' })}&_=${Date.now()}`,
        ]);
      }
    });
    ctx.setStatus({ state: 'ready', detail: 'latest scan' });
  },
};

export const trueColorLayer: OverlayDef = {
  id: 'truecolor',
  name: "Today's satellite pass",
  group: 'Satellite',
  icon: '📡',
  description: 'VIIRS corrected-reflectance true colour — what the planet actually looked like on the selected day.',
  attribution: NASA_ATTRIB,
  dated: true,
  adjustableOpacity: true,
  defaultOpacity: 1,
  mount(ctx) {
    addRaster(ctx, {
      id: 'truecolor',
      tiles: [gibsWms(GIBS.trueColor, { date: ctx.date, format: 'jpeg' })],
      attribution: NASA_ATTRIB,
      tileSize: 512,
      maxzoom: 9,
    });
    ctx.setStatus({ state: 'ready', detail: ctx.date });
  },
};
