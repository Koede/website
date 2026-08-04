import type {
  LayerSpecification,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  SourceSpecification,
} from 'maplibre-gl';
import type { Basemap } from './basemaps';
import type { PlaceDetails } from '../types';

export type OverlayGroup = 'Weather' | 'Fire & smoke' | 'Live data' | 'Transport' | 'Terrain' | 'Reference';

/** Draw order for everything the app adds on top of a basemap, lowest first. */
export const LAYER_SLOTS = ['imagery', 'reference', 'points', 'route'] as const;

export type LayerSlot = (typeof LAYER_SLOTS)[number];

export type OverlayId =
  | 'radar'
  | 'clouds'
  | 'temperature'
  | 'fires-viirs'
  | 'fires-modis'
  | 'smoke-aerosol'
  | 'smoke-aod'
  | 'goes-geocolor'
  | 'earthquakes'
  | 'truecolor'
  | 'transit'
  | 'cycling'
  | 'railways'
  | 'hillshade'
  | 'terrain3d'
  | 'buildings3d'
  | 'labels'
  | 'wikipedia';

export interface LegendItem {
  color: string;
  label: string;
  shape?: 'circle' | 'line' | 'swatch';
}

export type OverlayState = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

export interface OverlayStatus {
  state: OverlayState;
  /** Short note shown beside the layer name, e.g. "312 quakes" or "no data". */
  detail?: string;
}

export interface RadarFrame {
  /** Unix seconds. */
  time: number;
  /** Fully-qualified XYZ template for this frame. */
  tiles: string;
  forecast: boolean;
}

export interface RadarState {
  frames: RadarFrame[];
  index: number;
  playing: boolean;
}

/** Imperative handle the radar timeline UI drives. */
export interface RadarHandle {
  setIndex(index: number): void;
  setPlaying(playing: boolean): void;
}

/** Escape hatches an overlay can use to talk back to the React layer. */
export interface OverlayHooks {
  setStatus(id: OverlayId, status: OverlayStatus): void;
  selectPlace(place: PlaceDetails): void;
  setRadarState(state: RadarState | null): void;
}

/**
 * Everything an overlay is allowed to touch. Sources, layers, handlers, timers and
 * cleanups registered here are torn down automatically when the layer is switched
 * off — or when the basemap style is swapped out from under it and the overlay is
 * re-mounted against the new style.
 */
export interface OverlayContext {
  map: MapLibreMap;
  /** Aborted when the overlay unmounts — pass to fetch(). */
  signal: AbortSignal;
  /** Date selected in the UI (YYYY-MM-DD) for time-dimensioned imagery. */
  date: string;
  /** The basemap the overlay is being mounted onto. */
  basemap: Basemap;
  /** 0–1, from the layer's opacity slider. */
  opacity: number;
  hooks: OverlayHooks;
  addSource(id: string, source: SourceSpecification): void;
  /**
   * Layers are placed into a fixed stack rather than simply "on top", so that
   * turning layers on in a different order can't bury one behind another:
   *
   * - `imagery` — tinting the whole map; sits below the basemap's own labels
   * - `reference` — line work meant to be read over imagery, above labels
   * - `points` — clickable markers and extrusions, always above imagery
   */
  addLayer(layer: LayerSpecification, slot?: LayerSlot): void;
  onClick(layerId: string, handler: (e: MapLayerMouseEvent) => void): void;
  /** Runs on every map idle until the overlay unmounts. */
  onIdle(handler: () => void): void;
  every(ms: number, handler: () => void): void;
  onCleanup(fn: () => void): void;
  /** Publish an imperative handle for the UI (used by the radar timeline). */
  expose(handle: unknown): void;
  setStatus(status: OverlayStatus): void;
}

export interface OverlayDef {
  id: OverlayId;
  name: string;
  group: OverlayGroup;
  description: string;
  attribution: string;
  /** Emoji used as the layer glyph in the panel. */
  icon: string;
  /** Needs an OpenMapTiles vector basemap (i.e. not satellite/terrain/dark). */
  requiresVector?: boolean;
  /** Time-dimensioned: re-mounts when the date picker changes. */
  dated?: boolean;
  /** Shows an opacity slider; the overlay must honour ctx.opacity. */
  adjustableOpacity?: boolean;
  defaultOpacity?: number;
  legend?: LegendItem[];
  mount(ctx: OverlayContext): void | Promise<void>;
}
