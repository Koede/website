import { create } from 'zustand';
import type { BasemapId } from './map/basemaps';
import { DEFAULT_BASEMAP } from './map/basemaps';
import { defaultOpacities } from './map/overlays';
import type { OverlayId, OverlayStatus, RadarState } from './map/overlayTypes';
import { utcDate } from './map/overlays/helpers';
import type { LngLat, PlaceDetails, RouteResult, TravelMode, Waypoint } from './types';

export type Units = 'metric' | 'imperial';
export type PanelId = 'layers' | 'directions' | null;

export interface View {
  center: LngLat;
  zoom: number;
  pitch: number;
  bearing: number;
}

interface DirectionsState {
  waypoints: (Waypoint | null)[];
  mode: TravelMode;
  routes: RouteResult[];
  active: number;
  loading: boolean;
  error?: string;
}

interface AppState {
  view: View;
  basemap: BasemapId;
  overlays: OverlayId[];
  opacities: Record<string, number>;
  statuses: Partial<Record<OverlayId, OverlayStatus>>;
  /** Date for time-dimensioned imagery (NASA products), YYYY-MM-DD. */
  date: string;
  /** Hours ahead of now for the temperature layer, 0–48. */
  forecastHour: number;
  units: Units;
  radar: RadarState | null;
  place: PlaceDetails | undefined;
  placeLoading: boolean;
  panel: PanelId;
  contextMenu: { x: number; y: number; lngLat: LngLat } | null;

  directions: DirectionsState;

  setView(view: View): void;
  setBasemap(id: BasemapId): void;
  toggleOverlay(id: OverlayId): void;
  setOverlays(ids: OverlayId[]): void;
  setOpacity(id: OverlayId, value: number): void;
  setStatus(id: OverlayId, status: OverlayStatus): void;
  setDate(date: string): void;
  setForecastHour(hour: number): void;
  setUnits(units: Units): void;
  setRadar(state: RadarState | null): void;
  setPlace(place: PlaceDetails | undefined): void;
  setPlaceLoading(loading: boolean): void;
  setPanel(panel: PanelId): void;
  setContextMenu(menu: AppState['contextMenu']): void;

  setWaypoint(index: number, waypoint: Waypoint | null): void;
  addWaypoint(): void;
  removeWaypoint(index: number): void;
  swapWaypoints(): void;
  setMode(mode: TravelMode): void;
  setRoutes(routes: RouteResult[]): void;
  setActiveRoute(index: number): void;
  setRouteLoading(loading: boolean): void;
  setRouteError(error: string | undefined): void;
  clearDirections(): void;
}

const DEFAULT_VIEW: View = { center: [4.9041, 52.3676], zoom: 11, pitch: 0, bearing: 0 };

export const useStore = create<AppState>((set) => ({
  view: DEFAULT_VIEW,
  basemap: DEFAULT_BASEMAP,
  overlays: [],
  opacities: defaultOpacities(),
  statuses: {},
  // Same-day imagery is often still being processed, so default to yesterday.
  date: utcDate(1),
  forecastHour: 0,
  units: 'metric',
  radar: null,
  place: undefined,
  placeLoading: false,
  panel: 'layers',
  contextMenu: null,

  directions: { waypoints: [null, null], mode: 'driving', routes: [], active: 0, loading: false },

  setView: (view) => set({ view }),
  setBasemap: (basemap) => set({ basemap }),
  toggleOverlay: (id) =>
    set((state) => ({
      overlays: state.overlays.includes(id)
        ? state.overlays.filter((o) => o !== id)
        : [...state.overlays, id],
    })),
  setOverlays: (overlays) => set({ overlays }),
  setOpacity: (id, value) => set((state) => ({ opacities: { ...state.opacities, [id]: value } })),
  setStatus: (id, status) => set((state) => ({ statuses: { ...state.statuses, [id]: status } })),
  setDate: (date) => set({ date }),
  setForecastHour: (forecastHour) => set({ forecastHour }),
  setUnits: (units) => set({ units }),
  setRadar: (radar) => set({ radar }),
  setPlace: (place) => set({ place, placeLoading: false }),
  setPlaceLoading: (placeLoading) => set({ placeLoading }),
  setPanel: (panel) => set({ panel }),
  setContextMenu: (contextMenu) => set({ contextMenu }),

  setWaypoint: (index, waypoint) =>
    set((state) => {
      const waypoints = [...state.directions.waypoints];
      waypoints[index] = waypoint;
      return { directions: { ...state.directions, waypoints } };
    }),
  addWaypoint: () =>
    set((state) => ({
      directions: { ...state.directions, waypoints: [...state.directions.waypoints, null] },
    })),
  removeWaypoint: (index) =>
    set((state) => {
      if (state.directions.waypoints.length <= 2) return state;
      const waypoints = state.directions.waypoints.filter((_, i) => i !== index);
      return { directions: { ...state.directions, waypoints } };
    }),
  swapWaypoints: () =>
    set((state) => ({
      directions: { ...state.directions, waypoints: [...state.directions.waypoints].reverse() },
    })),
  setMode: (mode) => set((state) => ({ directions: { ...state.directions, mode } })),
  setRoutes: (routes) =>
    set((state) => ({ directions: { ...state.directions, routes, active: 0, loading: false, error: undefined } })),
  setActiveRoute: (active) => set((state) => ({ directions: { ...state.directions, active } })),
  setRouteLoading: (loading) => set((state) => ({ directions: { ...state.directions, loading } })),
  setRouteError: (error) =>
    set((state) => ({ directions: { ...state.directions, error, loading: false, routes: [] } })),
  clearDirections: () =>
    set((state) => ({
      directions: { ...state.directions, waypoints: [null, null], routes: [], error: undefined, loading: false },
    })),
}));
