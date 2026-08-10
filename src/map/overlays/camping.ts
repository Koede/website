import type { GeoJSONSource } from 'maplibre-gl';
import type { OverlayContext, OverlayDef } from '../overlayTypes';
import type { PlaceDetails, PlaceRow } from '../../types';
import { fetchCampsites, isDispersedCampsite, type Campsite } from '../../services/camping';
import { OSM_ATTRIB } from './helpers';

const FEE_LABEL: Record<string, string> = { no: 'Free', yes: 'Fee charged' };
const RESERVATION_LABEL: Record<string, string> = { no: 'First-come, first-served', yes: 'Reservation required' };

function campsiteRows(site: Campsite): PlaceRow[] {
  const rows: PlaceRow[] = [];
  const { tags } = site;
  if (tags.fee) rows.push({ label: 'Fee', value: FEE_LABEL[tags.fee] ?? tags.fee });
  if (tags.reservation) rows.push({ label: 'Reservation', value: RESERVATION_LABEL[tags.reservation] ?? tags.reservation });
  if (tags.capacity) rows.push({ label: 'Capacity', value: tags.capacity });
  if (tags.access && tags.access !== 'yes') rows.push({ label: 'Access', value: tags.access });
  if (tags.operator) rows.push({ label: 'Operator', value: tags.operator });
  if (tags.opening_hours) rows.push({ label: 'Open', value: tags.opening_hours });
  rows.push({ label: 'Coordinates', value: `${site.lngLat[1].toFixed(5)}, ${site.lngLat[0].toFixed(5)}` });
  return rows;
}

const RESERVABLE = new Set(['yes', 'required', 'recommended']);

/**
 * The nearest thing OSM has to a booking link is the site's own `website` tag —
 * for developed campgrounds that's routinely the reservation system itself
 * (recreation.gov, a state-park booking page, the operator's own form).
 */
function campsiteLink(tags: Record<string, string>): PlaceDetails['link'] {
  const href = tags.website ?? tags['contact:website'] ?? tags.url;
  if (!href) return undefined;
  return { label: RESERVABLE.has(tags.reservation ?? '') ? 'Reserve a site' : 'Website', href };
}

function campsiteToPlace(site: Campsite, icon: string, subtitle: string): PlaceDetails {
  return {
    id: `camp-${site.id}`,
    name: site.name,
    subtitle,
    lngLat: site.lngLat,
    source: 'layer',
    icon,
    rows: campsiteRows(site),
    link: campsiteLink(site.tags),
  };
}

interface CampingConfig {
  id: 'camping-dispersed' | 'camping-developed';
  name: string;
  icon: string;
  subtitle: string;
  color: string;
  description: string;
  predicate: (tags: Record<string, string>) => boolean;
}

/**
 * Shared machinery for both campsite layers: one Overpass fetch per viewport,
 * split client-side by {@link isDispersedCampsite} so a dispersed and a
 * developed layer switched on together never double-count a site.
 */
function campingLayer(config: CampingConfig): OverlayDef {
  return {
    id: config.id,
    name: config.name,
    group: 'Camping',
    icon: config.icon,
    description: config.description,
    attribution: OSM_ATTRIB,
    adjustableOpacity: true,
    defaultOpacity: 1,
    legend: [{ color: config.color, label: config.name, shape: 'circle' }],
    mount(ctx: OverlayContext) {
      let sites: Campsite[] = [];
      let requestId = 0;

      ctx.addSource(config.id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      ctx.addLayer(
        {
          id: config.id,
          type: 'circle',
          source: config.id,
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 12, 6, 16, 9],
            'circle-color': config.color,
            'circle-opacity': ctx.opacity,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#ffffff',
          },
        },
        'points',
      );

      const setData = (matched: Campsite[]) => {
        const source = ctx.map.getSource(config.id) as GeoJSONSource | undefined;
        source?.setData({
          type: 'FeatureCollection',
          features: matched.map((site) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: site.lngLat },
            properties: { id: site.id },
          })),
        });
      };

      const refresh = async () => {
        const zoom = ctx.map.getZoom();
        if (zoom < 7) {
          sites = [];
          setData([]);
          ctx.setStatus({ state: 'idle', detail: 'zoom in' });
          return;
        }

        const id = ++requestId;
        ctx.setStatus({ state: 'loading' });
        try {
          const bounds = ctx.map.getBounds();
          const all = await fetchCampsites(bounds.toArray(), ctx.signal);
          if (ctx.signal.aborted || id !== requestId) return;

          const matched = all.filter((site) => config.predicate(site.tags));
          sites = matched;
          setData(matched);
          ctx.setStatus(matched.length ? { state: 'ready', detail: `${matched.length} sites` } : { state: 'empty', detail: 'none nearby' });
        } catch (error) {
          if (ctx.signal.aborted) return;
          ctx.setStatus({ state: 'error', detail: (error as Error).message });
        }
      };

      ctx.onClick(config.id, (e) => {
        const featureId = e.features?.[0]?.properties?.id as string | undefined;
        const site = sites.find((s) => s.id === featureId);
        if (site) ctx.hooks.selectPlace(campsiteToPlace(site, config.icon, config.subtitle));
      });

      ctx.onIdle(() => void refresh());
      void refresh();
    },
  };
}

export const campingDispersedLayer: OverlayDef = campingLayer({
  id: 'camping-dispersed',
  name: 'Dispersed camping',
  icon: '⛺',
  subtitle: 'Dispersed campsite',
  color: '#2f9e44',
  description: 'Free, informal sites — first-come no-reservation or explicitly no-fee, from OpenStreetMap tags.',
  predicate: isDispersedCampsite,
});

export const campingDevelopedLayer: OverlayDef = campingLayer({
  id: 'camping-developed',
  name: 'Campgrounds & reservable sites',
  icon: '🏕️',
  subtitle: 'Campground',
  color: '#3b6fd6',
  description: 'Developed and bookable campgrounds — anything not tagged as free or first-come dispersed.',
  predicate: (tags) => !isDispersedCampsite(tags),
});
