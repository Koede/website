import {
  GeolocateControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
} from 'maplibre-gl';
import type { LayerSpecification, MapLayerMouseEvent, SourceSpecification } from 'maplibre-gl';
import { getBasemap, type BasemapId } from './basemaps';
import { getOverlay, OVERLAYS } from './overlays';
import {
  LAYER_SLOTS,
  type LayerSlot,
  type OverlayContext,
  type OverlayDef,
  type OverlayHooks,
  type OverlayId,
  type RadarHandle,
} from './overlayTypes';
import type { TemperatureHandle } from './overlays/weather';
import type { LngLat, PlaceDetails, RouteResult, Waypoint } from '../types';

interface Mounted {
  def: OverlayDef;
  abort: AbortController;
  sources: string[];
  layers: string[];
  timers: number[];
  cleanups: (() => void)[];
  idleHandlers: (() => void)[];
  clickHandlers: { layerId: string; handler: (e: MapLayerMouseEvent) => void }[];
  handle?: unknown;
}

export interface ControllerHooks extends OverlayHooks {
  onMapClick(lngLat: LngLat): void;
  onViewChange(view: { center: LngLat; zoom: number; pitch: number; bearing: number }): void;
  onContextMenu(point: { x: number; y: number }, lngLat: LngLat): void;
}

const ROUTE_SOURCE = 'atlas-route';
const ROUTE_LAYERS = ['atlas-route-casing', 'atlas-route-line'];

const SLOT_SOURCE = 'atlas-slots';

function slotLayerId(slot: LayerSlot): string {
  return `atlas-slot-${slot}`;
}

/**
 * Owns the MapLibre instance and everything drawn on it.
 *
 * The tricky part of a layered map is that `setStyle` throws away every source
 * and layer. Overlays therefore declare what they add through an
 * {@link OverlayContext} rather than touching the map directly, which lets this
 * class re-mount the active set against the new style and tear each one down
 * again — timers, fetches, handlers and DOM markers included — without every
 * overlay having to write its own cleanup.
 */
export class MapController {
  readonly map: MapLibreMap;

  private hooks: ControllerHooks;
  private mounted = new Map<OverlayId, Mounted>();
  private desired = new Set<OverlayId>();
  private basemapId: BasemapId;
  private date: string;
  private opacities: Record<string, number>;
  private labelAnchor: string | undefined;
  private routes: RouteResult[] = [];
  private activeRoute = 0;
  private waypointMarkers: Marker[] = [];
  private pinMarker: Marker | undefined;
  private styleReady = false;

  constructor(options: {
    container: HTMLElement;
    basemap: BasemapId;
    center: LngLat;
    zoom: number;
    pitch?: number;
    bearing?: number;
    date: string;
    opacities: Record<string, number>;
    hooks: ControllerHooks;
  }) {
    this.hooks = options.hooks;
    this.basemapId = options.basemap;
    this.date = options.date;
    this.opacities = options.opacities;

    this.map = new MapLibreMap({
      container: options.container,
      style: getBasemap(options.basemap).style,
      center: options.center,
      zoom: options.zoom,
      pitch: options.pitch ?? 0,
      bearing: options.bearing ?? 0,
      maxZoom: 20,
      attributionControl: false,
      // Keeps the globe/mercator seam out of the way at low zoom.
      renderWorldCopies: true,
    });

    this.map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right');
    this.map.addControl(new ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
    this.map.addControl(
      new GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
        showUserLocation: true,
      }),
      'bottom-right',
    );

    this.map.on('style.load', () => {
      this.styleReady = true;
      this.labelAnchor = this.findLabelAnchor();
      this.installSlots();
      // Everything below was destroyed with the previous style; rebuild it.
      this.mounted.clear();
      void this.syncOverlays();
      this.renderRoute();
    });

    this.map.on('moveend', () => {
      const centre = this.map.getCenter();
      this.hooks.onViewChange({
        center: [centre.lng, centre.lat],
        zoom: this.map.getZoom(),
        pitch: this.map.getPitch(),
        bearing: this.map.getBearing(),
      });
    });

    this.map.on('click', (event) => {
      // Overlay features handle their own clicks; don't also drop a pin.
      const interactive = this.interactiveLayerIds();
      if (interactive.length) {
        const hits = this.map.queryRenderedFeatures(event.point, { layers: interactive });
        if (hits.length) return;
      }
      this.hooks.onMapClick([event.lngLat.lng, event.lngLat.lat]);
    });

    this.map.on('contextmenu', (event) => {
      event.preventDefault();
      this.hooks.onContextMenu(
        { x: event.point.x, y: event.point.y },
        [event.lngLat.lng, event.lngLat.lat],
      );
    });

    // Tile failures are common with free providers; report them per layer rather
    // than letting a layer silently draw nothing.
    this.map.on('error', (event) => {
      const sourceId = (event as unknown as { sourceId?: string }).sourceId;
      if (!sourceId) return;
      for (const [id, entry] of this.mounted) {
        if (entry.sources.includes(sourceId)) {
          this.hooks.setStatus(id, { state: 'error', detail: 'tiles unavailable' });
          return;
        }
      }
    });
  }

  destroy(): void {
    this.unmountAll(false);
    this.map.remove();
  }

  /* ----------------------------------------------------------------- *
   * Basemap
   * ----------------------------------------------------------------- */

  setBasemap(id: BasemapId): void {
    if (id === this.basemapId) return;
    this.basemapId = id;
    this.styleReady = false;
    // Overlays keep running against a style that no longer exists otherwise.
    this.unmountAll(true);
    this.map.setStyle(getBasemap(id).style, { diff: false });
  }

  /* ----------------------------------------------------------------- *
   * Overlays
   * ----------------------------------------------------------------- */

  setOverlays(ids: OverlayId[]): void {
    this.desired = new Set(ids);
    void this.syncOverlays();
  }

  setDate(date: string): void {
    if (date === this.date) return;
    this.date = date;
    // Re-mount only the layers that actually vary with time.
    for (const [id, entry] of [...this.mounted]) {
      if (entry.def.dated) {
        this.unmount(id, false);
      }
    }
    void this.syncOverlays();
  }

  setOpacity(id: OverlayId, value: number): void {
    this.opacities[id] = value;
    const entry = this.mounted.get(id);
    if (!entry) return;

    for (const layerId of entry.layers) {
      const layer = this.map.getLayer(layerId);
      if (!layer) continue;
      if (layer.type === 'raster') {
        this.map.setPaintProperty(layerId, 'raster-opacity', value);
      } else if (layer.type === 'hillshade') {
        this.map.setPaintProperty(layerId, 'hillshade-exaggeration', value);
      } else if (layer.type === 'fill-extrusion') {
        this.map.setPaintProperty(layerId, 'fill-extrusion-opacity', value);
      }
    }
    if (id === 'terrain3d') {
      this.map.setTerrain({ source: 'atlas-dem', exaggeration: 0.5 + value * 2 });
    }
  }

  getHandle<T>(id: OverlayId): T | undefined {
    return this.mounted.get(id)?.handle as T | undefined;
  }

  setRadarFrame(index: number): void {
    this.getHandle<RadarHandle>('radar')?.setIndex(index);
    this.getHandle<RadarHandle>('clouds')?.setIndex(index);
  }

  setRadarPlaying(playing: boolean): void {
    this.getHandle<RadarHandle>('radar')?.setPlaying(playing);
    this.getHandle<RadarHandle>('clouds')?.setPlaying(playing);
  }

  setForecastHour(hour: number): void {
    this.getHandle<TemperatureHandle>('temperature')?.setHour(hour);
  }

  setUnits(units: 'metric' | 'imperial'): void {
    this.getHandle<TemperatureHandle>('temperature')?.setUnits(units);
  }

  private async syncOverlays(): Promise<void> {
    if (!this.styleReady) return;

    for (const id of [...this.mounted.keys()]) {
      if (!this.desired.has(id)) this.unmount(id, false);
    }

    for (const id of this.desired) {
      if (this.mounted.has(id)) continue;
      const def = getOverlay(id);
      if (!def) continue;
      if (def.requiresVector && !getBasemap(this.basemapId).vector) {
        this.hooks.setStatus(id, { state: 'error', detail: 'needs a vector basemap' });
        continue;
      }
      await this.mount(def);
    }
  }

  private async mount(def: OverlayDef): Promise<void> {
    const abort = new AbortController();
    const entry: Mounted = {
      def,
      abort,
      sources: [],
      layers: [],
      timers: [],
      cleanups: [],
      idleHandlers: [],
      clickHandlers: [],
    };
    this.mounted.set(def.id, entry);
    this.hooks.setStatus(def.id, { state: 'loading' });

    const ctx: OverlayContext = {
      map: this.map,
      signal: abort.signal,
      date: this.date,
      basemap: getBasemap(this.basemapId),
      opacity: this.opacities[def.id] ?? def.defaultOpacity ?? 1,
      hooks: this.hooks,
      addSource: (id, source: SourceSpecification) => {
        if (this.map.getSource(id)) return;
        this.map.addSource(id, source);
        entry.sources.push(id);
      },
      addLayer: (layer: LayerSpecification, slot: LayerSlot = 'imagery') => {
        if (this.map.getLayer(layer.id)) return;
        this.map.addLayer(layer, this.slotAnchor(slot));
        entry.layers.push(layer.id);
      },
      onClick: (layerId, handler) => {
        this.map.on('click', layerId, handler);
        entry.clickHandlers.push({ layerId, handler });

        const enter = () => (this.map.getCanvas().style.cursor = 'pointer');
        const leave = () => (this.map.getCanvas().style.cursor = '');
        this.map.on('mouseenter', layerId, enter);
        this.map.on('mouseleave', layerId, leave);
        entry.cleanups.push(() => {
          this.map.off('mouseenter', layerId, enter);
          this.map.off('mouseleave', layerId, leave);
        });
      },
      onIdle: (handler) => {
        this.map.on('idle', handler);
        entry.idleHandlers.push(handler);
      },
      every: (ms, handler) => {
        entry.timers.push(window.setInterval(handler, ms));
      },
      onCleanup: (fn) => entry.cleanups.push(fn),
      expose: (handle) => {
        entry.handle = handle;
      },
      setStatus: (status) => this.hooks.setStatus(def.id, status),
    };

    try {
      await def.mount(ctx);
    } catch (error) {
      if (!abort.signal.aborted) {
        this.hooks.setStatus(def.id, { state: 'error', detail: (error as Error).message });
      }
    }
  }

  /**
   * @param styleGone when the style was replaced, its sources and layers are
   * already gone and removing them would throw.
   */
  private unmount(id: OverlayId, styleGone: boolean): void {
    const entry = this.mounted.get(id);
    if (!entry) return;
    this.mounted.delete(id);

    entry.abort.abort();
    entry.timers.forEach((timer) => window.clearInterval(timer));
    entry.idleHandlers.forEach((handler) => this.map.off('idle', handler));
    entry.clickHandlers.forEach(({ layerId, handler }) => this.map.off('click', layerId, handler));
    entry.cleanups.forEach((fn) => {
      try {
        fn();
      } catch {
        // A cleanup touching a destroyed style shouldn't block the others.
      }
    });

    if (!styleGone) {
      entry.layers.forEach((layerId) => {
        if (this.map.getLayer(layerId)) this.map.removeLayer(layerId);
      });
      entry.sources.forEach((sourceId) => {
        if (this.map.getSource(sourceId)) this.map.removeSource(sourceId);
      });
    }

    this.hooks.setStatus(id, { state: 'idle' });
  }

  private unmountAll(styleGone: boolean): void {
    for (const id of [...this.mounted.keys()]) this.unmount(id, styleGone);
  }

  private interactiveLayerIds(): string[] {
    const ids: string[] = [];
    for (const entry of this.mounted.values()) {
      for (const { layerId } of entry.clickHandlers) {
        if (this.map.getLayer(layerId)) ids.push(layerId);
      }
    }
    return ids;
  }

  /** First symbol layer, i.e. where the basemap starts drawing labels. */
  private findLabelAnchor(): string | undefined {
    return this.map.getStyle().layers?.find((layer) => layer.type === 'symbol')?.id;
  }

  /**
   * Empty marker layers that divide the stack into slots. Overlays insert
   * *before* their slot's marker, so draw order follows the slot list rather
   * than the order the user happened to switch layers on in.
   */
  private installSlots(): void {
    if (!this.map.getSource(SLOT_SOURCE)) {
      this.map.addSource(SLOT_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }
    for (const slot of LAYER_SLOTS) {
      if (this.map.getLayer(slotLayerId(slot))) continue;
      this.map.addLayer(
        { id: slotLayerId(slot), type: 'circle', source: SLOT_SOURCE },
        // Only the imagery slot goes beneath the basemap's labels; the rest
        // are appended, which puts them above.
        slot === 'imagery' ? this.labelAnchor : undefined,
      );
    }
  }

  private slotAnchor(slot: LayerSlot): string | undefined {
    const id = slotLayerId(slot);
    return this.map.getLayer(id) ? id : undefined;
  }

  /* ----------------------------------------------------------------- *
   * Route + markers
   * ----------------------------------------------------------------- */

  setRoutes(routes: RouteResult[], waypoints: Waypoint[], active = 0): void {
    this.routes = routes;
    this.activeRoute = active;
    this.renderRoute();
    this.renderWaypoints(waypoints);
  }

  setActiveRoute(index: number): void {
    this.activeRoute = index;
    this.renderRoute();
  }

  clearRoutes(): void {
    this.routes = [];
    this.renderRoute();
    this.renderWaypoints([]);
  }

  private renderRoute(): void {
    if (!this.styleReady) return;

    for (const layerId of ROUTE_LAYERS) {
      if (this.map.getLayer(layerId)) this.map.removeLayer(layerId);
    }
    if (this.map.getSource(ROUTE_SOURCE)) this.map.removeSource(ROUTE_SOURCE);
    if (!this.routes.length) return;

    const features: GeoJSON.Feature[] = this.routes.map((route, index) => ({
      type: 'Feature',
      geometry: route.geometry,
      properties: { active: index === this.activeRoute ? 1 : 0, index },
    }));
    // Draw the selected route last so it sits above the alternatives.
    features.sort((a, b) => Number(a.properties!.active) - Number(b.properties!.active));

    this.map.addSource(ROUTE_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features } });

    const anchor = this.slotAnchor('route');

    this.map.addLayer(
      {
        id: 'atlas-route-casing',
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'active'], 1], '#0b4ea2', '#94a3b8'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 6, 16, 14],
          'line-opacity': ['case', ['==', ['get', 'active'], 1], 1, 0.6],
        },
      },
      anchor,
    );

    this.map.addLayer(
      {
        id: 'atlas-route-line',
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'active'], 1], '#1a73e8', '#cbd5e1'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 3.5, 16, 9],
          'line-opacity': ['case', ['==', ['get', 'active'], 1], 1, 0.9],
        },
      },
      anchor,
    );
  }

  private renderWaypoints(waypoints: Waypoint[]): void {
    this.waypointMarkers.forEach((marker) => marker.remove());
    this.waypointMarkers = waypoints.map((waypoint, index) => {
      const element = document.createElement('div');
      element.className = 'route-pin';
      element.dataset.role = index === 0 ? 'origin' : index === waypoints.length - 1 ? 'destination' : 'via';
      element.textContent = index === 0 ? 'A' : index === waypoints.length - 1 ? 'B' : String(index);
      return new Marker({ element, anchor: 'bottom' })
        .setLngLat(waypoint.lngLat)
        .setPopup(new Popup({ offset: 18, closeButton: false }).setText(waypoint.label))
        .addTo(this.map);
    });
  }

  /* ----------------------------------------------------------------- *
   * Selection
   * ----------------------------------------------------------------- */

  showPin(place: PlaceDetails | undefined): void {
    this.pinMarker?.remove();
    this.pinMarker = undefined;
    if (!place) return;

    const element = document.createElement('div');
    element.className = 'place-pin';
    element.textContent = place.icon ?? '📍';
    this.pinMarker = new Marker({ element, anchor: 'bottom' }).setLngLat(place.lngLat).addTo(this.map);
  }

  focus(place: PlaceDetails): void {
    if (place.bbox && place.bbox[0] !== place.bbox[2]) {
      this.map.fitBounds(
        [
          [place.bbox[0], place.bbox[1]],
          [place.bbox[2], place.bbox[3]],
        ],
        { padding: { top: 96, bottom: 220, left: 420, right: 96 }, maxZoom: 16, duration: 900 },
      );
      return;
    }
    this.map.flyTo({ center: place.lngLat, zoom: Math.max(this.map.getZoom(), 14), duration: 900 });
  }

  fitRoute(route: RouteResult): void {
    const coords = route.geometry.coordinates;
    if (!coords.length) return;
    const bounds = coords.reduce(
      (acc, coord) => acc.extend(coord as [number, number]),
      new LngLatBounds(coords[0] as [number, number], coords[0] as [number, number]),
    );
    this.map.fitBounds(bounds, {
      padding: { top: 96, bottom: 160, left: 420, right: 96 },
      duration: 900,
    });
  }

  /** All overlay definitions, for building the panel. */
  static get catalog(): OverlayDef[] {
    return OVERLAYS;
  }
}
