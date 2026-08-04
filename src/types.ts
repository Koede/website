export type LngLat = [number, number];

export interface PlaceRow {
  label: string;
  value: string;
}

/** Whatever is currently shown in the place card. */
export interface PlaceDetails {
  id: string;
  name: string;
  subtitle?: string;
  lngLat: LngLat;
  source: 'search' | 'reverse' | 'layer';
  /** Emoji shown in the card header. */
  icon?: string;
  rows?: PlaceRow[];
  /** External link, e.g. a source's own page for the feature. */
  link?: { label: string; href: string };
  /** Bounding box to fit when the place is selected, if known. */
  bbox?: [number, number, number, number];
}
