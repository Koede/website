import { createContext, useContext } from 'react';
import type { MapController } from './map/MapController';

export const MapContext = createContext<MapController | null>(null);

export function useMapController(): MapController | null {
  return useContext(MapContext);
}
