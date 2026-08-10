# Atlas

An open-data weather map. Forecast temperatures sit above every town on screen,
animated precipitation radar plays over the top, and live fire and smoke layers
show what's burning and where the plume is going.

Every data source is free and **keyless**. There is no API key to configure, no
account to create, and no server to run — it builds to static files.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static bundle in dist/
npm run preview  # serve the built bundle
```

## What it does

**Temperatures over towns.** The headline layer: a chip above each town label
showing the forecast temperature and conditions, coloured by how warm it is.
Scrub the forecast slider to step through the next 48 hours; the chips relabel
instantly. Toggle °C/°F.

**Click anywhere for a forecast.** Drop a pin on any point and the card gives you
current conditions — temperature, what it feels like, wind, humidity,
precipitation — plus a twelve-hour outlook.

**Radar with a timeline.** Two hours of observed precipitation plus a 30-minute
nowcast, with play/pause and frame scrubbing.

**Search** — find a place by name via Nominatim.

**Shareable URLs** — the hash carries the view, basemap and active layers, in the
same `#map=zoom/lat/lng` form OpenStreetMap uses. Copy the URL, keep the map.

### Layers

**Weather**
- **Temperatures** — forecast temperature above each town, up to 48 hours ahead.
- **Precipitation radar** — animated RainViewer radar and nowcast.
- **Infrared clouds** — geostationary IR imagery; works at night.

**Fire & smoke**
- **Active fires (VIIRS)** — 375 m thermal anomaly detections, NOAA-20 + Suomi NPP.
- **Active fires (MODIS)** — 1 km detections from Terra and Aqua.
- **Smoke plumes** — OMPS UV aerosol index; it responds to light-absorbing
  particles, so smoke and dust show up even over cloud.
- **Haze & aerosol depth** — MODIS aerosol optical depth.
- **GOES GeoColor** — near-real-time composite where plumes are visible directly.

**Camping**
- **Dispersed camping** — free, informal sites: no fee, first-come no-reservation,
  or tagged `informal`/`backcountry` in OpenStreetMap.
- **Campgrounds & reservable sites** — everything else tagged `tourism=camp_site`:
  developed campgrounds and sites that require booking.

Click a site for its details — fee, reservation policy, capacity, operator — plus
the same forecast strip as any other pin, so a campsite's weather is one click
from finding it.

**Satellite** — the day's VIIRS true-colour pass, and place labels for reading
names over imagery.

**Terrain** — hillshade and 3D terrain, for weather that follows the landform.

Each layer has an opacity slider and a legend; the NASA products are
time-dimensioned and follow the imagery-date picker.

### Basemaps

| Basemap | Source |
| --- | --- |
| Default | OpenFreeMap Liberty (vector) |
| Minimal | OpenFreeMap Positron (vector) |
| Dark | CARTO Dark Matter |
| Satellite | Esri World Imagery |
| Terrain | OpenTopoMap |

## How it fits together

```
src/
  map/
    MapController.ts   owns the MapLibre instance and the layer lifecycle
    basemaps.ts        basemap style definitions
    overlayTypes.ts    the overlay contract and the layer slot order
    overlays/          one module per layer, grouped by theme
  services/            one module per upstream API
  components/          panels, search, timeline, place card
  store.ts             app state (zustand)
```

Three details carry most of the weight:

**Town positions come from the basemap.** Vector basemaps already carry a `place`
layer, so the temperature layer reads the exact points the map draws its own
labels at — which is why a chip lands directly above the name rather than near
it. Raster basemaps have no such data, so it falls back to Overpass.

**Overlays declare, they don't mutate.** `setStyle` destroys every source and
layer, so each overlay registers what it adds through an `OverlayContext`. The
controller can then re-mount the active set against a new basemap and tear each
one down completely — timers, in-flight fetches, handlers and DOM markers
included — without every layer writing its own cleanup.

**Draw order is fixed, not incidental.** Layers go into named slots
(`imagery` → `reference` → `points`) rather than simply on top, so switching
layers on in a different order can't bury one behind another.

## Notes

- Forecasts for every visible town arrive in a single batched Open-Meteo request
  covering three days, so moving the forecast slider is a relabel, not a refetch.
- Chips are culled by importance when they would overlap, which keeps dense
  regions readable without dropping the towns that matter.
- `src/map/worker.ts` pins MapLibre's worker URL to a Vite-bundled worker.
  MapLibre resolves it at runtime, which no bundler can see through; without this
  the worker request falls through to the SPA fallback and every layer that parses
  geometry off the main thread silently draws nothing.
- NASA GIBS layers are requested over WMS rather than WMTS so that a product's
  tile-matrix depth can't mismatch the map's zoom levels. Product identifiers are
  collected at the top of `src/map/overlays/fire.ts`.
- The public Nominatim and Overpass endpoints are shared community infrastructure
  with rate limits. Fine for personal use; anything heavier should point at your
  own instances.

## Attribution

Map data © OpenStreetMap contributors. Imagery and data from OpenFreeMap, CARTO,
Esri, OpenTopoMap, NASA EOSDIS GIBS, RainViewer, Open-Meteo and AWS Terrain
Tiles. The in-app attribution bar credits whichever sources are currently in use.
