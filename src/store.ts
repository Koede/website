import { create } from 'zustand';
import type { BasemapId } from './map/basemaps';
import { DEFAULT_BASEMAP } from './map/basemaps';
import { defaultOpacities, DEFAULT_OVERLAYS } from './map/overlays';
import type { OverlayId, OverlayStatus, RadarState } from './map/overlayTypes';
import { utcDate } from './map/overlays/helpers';
import type { LngLat, PlaceDetails } from './types';

export type Units = 'metric' | 'imperial';

export interface View {
  center: LngLat;
  zoom: number;
  pitch: number;
  bearing: number;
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
  contextMenu: { x: number; y: number; lngLat: LngLat } | null;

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
  setContextMenu(menu: AppState['contextMenu']): void;
}

const DEFAULT_VIEW: View = { center: [4.9041, 52.3676], zoom: 8, pitch: 0, bearing: 0 };

export const useStore = create<AppState>((set) => ({
  view: DEFAULT_VIEW,
  basemap: DEFAULT_BASEMAP,
  overlays: DEFAULT_OVERLAYS,
  opacities: defaultOpacities(),
  statuses: {},
  // Same-day imagery is often still being processed, so default to yesterday.
  date: utcDate(1),
  forecastHour: 0,
  units: 'metric',
  radar: null,
  place: undefined,
  placeLoading: false,
  contextMenu: null,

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
  setContextMenu: (contextMenu) => set({ contextMenu }),
}));
