export type LngLat = [number, number];

export interface PlaceRow {
  label: string;
  value: string;
  href?: string;
}

/** Whatever is currently shown in the bottom-left place card. */
export interface PlaceDetails {
  id: string;
  name: string;
  subtitle?: string;
  lngLat: LngLat;
  source: 'search' | 'reverse' | 'layer' | 'poi';
  /** Emoji shown in the card header. */
  icon?: string;
  rows?: PlaceRow[];
  /** External link, e.g. a USGS event page or Wikipedia article. */
  link?: { label: string; href: string };
  /** Bounding box to fit when the place is selected, if known. */
  bbox?: [number, number, number, number];
}

export type TravelMode = 'driving' | 'cycling' | 'walking';

export interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  name: string;
  modifier?: string;
  type: string;
}

export interface RouteResult {
  distance: number;
  duration: number;
  geometry: GeoJSON.LineString;
  steps: RouteStep[];
}

export interface Waypoint {
  label: string;
  lngLat: LngLat;
}
