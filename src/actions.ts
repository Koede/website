import { useMemo } from 'react';
import { useMapController } from './mapContext';
import type { MapController } from './map/MapController';
import { useStore } from './store';
import { reverseGeocode } from './services/nominatim';
import type { LngLat, PlaceDetails } from './types';

let reverseAbort: AbortController | undefined;

/**
 * Drops a pin immediately, then fills in the address once Nominatim answers.
 * Shared by the map click handler and the right-click menu.
 */
export async function dropPinAt(controller: MapController | null, lngLat: LngLat): Promise<void> {
  const store = useStore.getState();
  store.setContextMenu(null);

  const provisional: PlaceDetails = {
    id: `pin-${lngLat.join(',')}`,
    name: 'Dropped pin',
    lngLat,
    source: 'reverse',
    icon: '📍',
    rows: [{ label: 'Coordinates', value: `${lngLat[1].toFixed(5)}, ${lngLat[0].toFixed(5)}` }],
  };
  store.setPlace(provisional);
  store.setPlaceLoading(true);
  controller?.showPin(provisional);

  reverseAbort?.abort();
  reverseAbort = new AbortController();
  try {
    const place = await reverseGeocode(lngLat, controller?.map.getZoom() ?? 14, reverseAbort.signal);
    useStore.getState().setPlace(place);
    controller?.showPin(place);
  } catch {
    // Keep the provisional pin — the coordinates are still useful on their own.
    useStore.getState().setPlaceLoading(false);
  }
}

/** Actions that need both the store and the live map. */
export function useActions() {
  const controller = useMapController();

  return useMemo(
    () => ({
      /** Show a place in the card, pin it and move the camera to it. */
      selectPlace(place: PlaceDetails, focus = true) {
        useStore.getState().setPlace(place);
        useStore.getState().setContextMenu(null);
        controller?.showPin(place);
        if (focus) controller?.focus(place);
      },

      clearPlace() {
        useStore.getState().setPlace(undefined);
        controller?.showPin(undefined);
      },

      dropPin: (lngLat: LngLat) => dropPinAt(controller, lngLat),

      /** Load a place into a directions field and open the panel. */
      routeFrom(place: PlaceDetails, index: 0 | 1) {
        const store = useStore.getState();
        store.setWaypoint(index, { label: place.name, lngLat: place.lngLat });
        store.setPanel('directions');
        store.setContextMenu(null);
      },
    }),
    [controller],
  );
}
