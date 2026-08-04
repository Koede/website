import type { OverlayDef, OverlayContext } from '../overlayTypes';
import { addRaster, OSM_ATTRIB } from './helpers';

const DEM_SOURCE = 'atlas-dem';

const DEM_ATTRIB =
  '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a> on AWS Open Data';

/**
 * Terrarium-encoded elevation tiles, free and keyless via the AWS Open Data
 * registry. Both the hillshade and the 3D terrain layers read from this one
 * source, so mounting is idempotent.
 */
function ensureDem(ctx: OverlayContext): void {
  if (ctx.map.getSource(DEM_SOURCE)) return;
  ctx.addSource(DEM_SOURCE, {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 15,
    attribution: DEM_ATTRIB,
  });
}

export const hillshadeLayer: OverlayDef = {
  id: 'hillshade',
  name: 'Hillshade',
  group: 'Terrain',
  icon: '⛰️',
  description: 'Shaded relief computed from elevation tiles — gives any basemap a sense of landform.',
  attribution: DEM_ATTRIB,
  adjustableOpacity: true,
  defaultOpacity: 0.45,
  mount(ctx) {
    ensureDem(ctx);
    ctx.addLayer(
      {
        id: 'hillshade',
        type: 'hillshade',
        source: DEM_SOURCE,
        paint: {
          'hillshade-exaggeration': ctx.opacity,
          'hillshade-shadow-color': ctx.basemap.dark ? '#000000' : '#4a4238',
          'hillshade-highlight-color': ctx.basemap.dark ? '#5b6472' : '#ffffff',
        },
      },
      'imagery',
    );
    ctx.setStatus({ state: 'ready' });
  },
};

export const terrain3dLayer: OverlayDef = {
  id: 'terrain3d',
  name: '3D terrain',
  group: 'Terrain',
  icon: '🏔️',
  description: 'Drapes the map over real elevation. Right-drag (or two-finger drag) to tilt the camera.',
  attribution: DEM_ATTRIB,
  adjustableOpacity: true,
  defaultOpacity: 0.5,
  mount(ctx) {
    ensureDem(ctx);
    // Opacity doubles as an exaggeration control here: 0.5 → 1.5×.
    ctx.map.setTerrain({ source: DEM_SOURCE, exaggeration: 0.5 + ctx.opacity * 2 });
    // Sky and fog are style-level settings in MapLibre, not a layer.
    ctx.map.setSky({
      'sky-color': ctx.basemap.dark ? '#0b1220' : '#8ec5ff',
      'sky-horizon-blend': 0.6,
      'horizon-color': ctx.basemap.dark ? '#1e293b' : '#e6f0ff',
      'horizon-fog-blend': 0.7,
      'fog-color': ctx.basemap.dark ? '#0f172a' : '#dbe7f5',
      'fog-ground-blend': 0.6,
    });

    if (ctx.map.getPitch() < 20) {
      ctx.map.easeTo({ pitch: 55, duration: 900 });
    }

    ctx.onCleanup(() => {
      ctx.map.setTerrain(null);
      if (ctx.map.getPitch() > 0) ctx.map.easeTo({ pitch: 0, duration: 600 });
    });
    ctx.setStatus({ state: 'ready' });
  },
};

export const buildings3dLayer: OverlayDef = {
  id: 'buildings3d',
  name: '3D buildings',
  group: 'Terrain',
  icon: '🏢',
  description: 'Extrudes building footprints to their tagged height. Needs a vector basemap.',
  attribution: OSM_ATTRIB,
  requiresVector: true,
  adjustableOpacity: true,
  defaultOpacity: 0.85,
  mount(ctx) {
    const source = findVectorSource(ctx);
    if (!source) {
      ctx.setStatus({ state: 'error', detail: 'no vector source' });
      return;
    }

    ctx.addLayer(
      {
        id: 'atlas-buildings-3d',
        type: 'fill-extrusion',
        source,
        'source-layer': 'building',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': ctx.basemap.dark ? '#2b3444' : '#d8d3cc',
          // Fade the extrusions in over a zoom level so they don't pop.
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14,
            0,
            15.5,
            ['coalesce', ['get', 'render_height'], ['get', 'height'], 8],
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
          'fill-extrusion-opacity': ctx.opacity,
        },
      },
      'points',
    );

    if (ctx.map.getPitch() < 20) ctx.map.easeTo({ pitch: 50, duration: 900 });
    ctx.setStatus({ state: 'ready' });
  },
};

export const labelsLayer: OverlayDef = {
  id: 'labels',
  name: 'Place labels',
  group: 'Reference',
  icon: '🔤',
  description: 'Street and place names on top of imagery — the missing half of a satellite view.',
  attribution: `${OSM_ATTRIB}, <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>`,
  adjustableOpacity: true,
  defaultOpacity: 1,
  mount(ctx) {
    // Light-on-dark lettering over dark basemaps, dark-on-light over pale ones.
    const variant = ctx.basemap.dark ? 'dark_only_labels' : 'light_only_labels';
    addRaster(ctx, {
      id: 'labels',
      tiles: ['a', 'b', 'c'].map((s) => `https://${s}.basemaps.cartocdn.com/${variant}/{z}/{x}/{y}@2x.png`),
      attribution: 'CARTO',
      maxzoom: 20,
      slot: 'reference',
    });
    ctx.setStatus({ state: 'ready' });
  },
};

/** Prefers the conventional OpenMapTiles source name, else the first vector one. */
function findVectorSource(ctx: OverlayContext): string | undefined {
  if (ctx.map.getSource('openmaptiles')) return 'openmaptiles';
  const sources = ctx.map.getStyle().sources ?? {};
  return Object.keys(sources).find((id) => sources[id].type === 'vector');
}
