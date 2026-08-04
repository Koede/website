import type { StyleSpecification } from 'maplibre-gl';

export type BasemapId = 'standard' | 'light' | 'dark' | 'satellite' | 'terrain';

export interface Basemap {
  id: BasemapId;
  name: string;
  /** Short line shown under the name in the basemap switcher. */
  blurb: string;
  /** Vector styles expose an OpenMapTiles-schema source we can build 3D buildings from. */
  vector: boolean;
  /** Colour used for the swatch in the switcher, so it reads without loading a thumbnail. */
  swatch: string;
  /** Dark basemaps get light-on-dark UI accents for route lines, markers, etc. */
  dark: boolean;
  style: string | StyleSpecification;
}

const OSM_ATTRIB = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>';

const CARTO_ATTRIB = `${OSM_ATTRIB}, <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">© CARTO</a>`;

/**
 * Builds a minimal MapLibre style around a single XYZ raster source. Used for the
 * basemaps that have no vector equivalent (imagery, topo, dark).
 */
function rasterStyle(options: {
  tiles: string[];
  attribution: string;
  maxzoom?: number;
  tileSize?: number;
  background: string;
}): StyleSpecification {
  return {
    version: 8,
    // Glyphs are needed by any symbol layer added on top (labels overlay, POI layers).
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      basemap: {
        type: 'raster',
        tiles: options.tiles,
        tileSize: options.tileSize ?? 256,
        maxzoom: options.maxzoom ?? 19,
        attribution: options.attribution,
      },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': options.background },
      },
      {
        id: 'basemap',
        type: 'raster',
        source: 'basemap',
        paint: { 'raster-opacity': 1 },
      },
    ],
  };
}

export const BASEMAPS: Basemap[] = [
  {
    id: 'standard',
    name: 'Default',
    blurb: 'OpenStreetMap vector',
    vector: true,
    swatch: '#e8e0d8',
    dark: false,
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    id: 'light',
    name: 'Minimal',
    blurb: 'Muted, data-first',
    vector: true,
    swatch: '#f2f2f0',
    dark: false,
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  {
    id: 'dark',
    name: 'Dark',
    blurb: 'Night palette',
    vector: false,
    swatch: '#1b1b1d',
    dark: true,
    style: rasterStyle({
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      attribution: CARTO_ATTRIB,
      maxzoom: 20,
      background: '#0e0e10',
    }),
  },
  {
    id: 'satellite',
    name: 'Satellite',
    blurb: 'Global aerial imagery',
    vector: false,
    swatch: '#3d5730',
    dark: true,
    style: rasterStyle({
      // Note the {y}/{x} ordering — ArcGIS REST tiles are row/column, not x/y.
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      attribution:
        'Imagery © <a href="https://www.esri.com" target="_blank" rel="noreferrer">Esri</a>, Maxar, Earthstar Geographics',
      maxzoom: 19,
      background: '#0b1a26',
    }),
  },
  {
    id: 'terrain',
    name: 'Terrain',
    blurb: 'Contours & relief',
    vector: false,
    swatch: '#cdb99a',
    dark: false,
    style: rasterStyle({
      tiles: [
        'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://c.tile.opentopomap.org/{z}/{x}/{y}.png',
      ],
      attribution: `${OSM_ATTRIB}, <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a> (CC-BY-SA)`,
      // OpenTopoMap stops at z17; MapLibre will overzoom the last level past that.
      maxzoom: 17,
      background: '#f0ece3',
    }),
  },
];

export const DEFAULT_BASEMAP: BasemapId = 'standard';

export function getBasemap(id: BasemapId): Basemap {
  return BASEMAPS.find((b) => b.id === id) ?? BASEMAPS[0];
}
