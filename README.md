# Atlas

A Google Maps–style web map: search, directions, basemap switching, and a stack of
live data layers — weather, fire and smoke, earthquakes, transport and terrain.

Every data source is free and **keyless**. There is no API key to configure, no
account to create, and no server to run — it builds to static files.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static bundle in dist/
npm run preview  # serve the built bundle
```

## What it does

**Search** — geocoding via Nominatim, with results ranked toward the current
viewport. Enter picks the top hit.

**Directions** — driving, cycling and walking routes from OSRM, with
alternatives, turn-by-turn steps and multi-stop support. Right-click the map for
“Directions from here” / “to here”, or use *Start here* / *Directions* on any
place card.

**Place cards** — click anywhere to drop a pin and reverse-geocode it; click a
data feature (an earthquake, a Wikipedia article) for its details.

**Shareable URLs** — the hash carries the view, basemap and active layers, in the
same `#map=zoom/lat/lng` form OpenStreetMap uses. Copy the URL, keep the map.

### Basemaps

| Basemap | Source |
| --- | --- |
| Default | OpenFreeMap Liberty (vector) |
| Minimal | OpenFreeMap Positron (vector) |
| Dark | CARTO Dark Matter |
| Satellite | Esri World Imagery |
| Terrain | OpenTopoMap |

### Data layers

**Weather**
- **Temperatures** — the forecast temperature above every town on screen, weather-map
  style. Scrub the slider to see the next 48 hours; toggle °C/°F.
- **Precipitation radar** — animated RainViewer radar, two hours back plus a
  30-minute nowcast, with a play/scrub timeline.
- **Infrared clouds** — geostationary IR imagery, works at night.

**Fire & smoke**
- **Active fires (VIIRS)** — 375 m thermal anomaly detections, NOAA-20 + Suomi NPP.
- **Active fires (MODIS)** — 1 km detections from Terra and Aqua.
- **Smoke plumes** — OMPS UV aerosol index; responds to light-absorbing particles,
  so smoke and dust show up even over cloud.
- **Haze & aerosol depth** — MODIS aerosol optical depth.
- **GOES GeoColor** — near-real-time composite where plumes are visible directly.

**Live data** — earthquakes (USGS, M2.5+ for the past week, clickable) and the
day's VIIRS true-colour satellite pass.

**Transport** — public transport (ÖPNVKarte), cycling (CyclOSM), railways
(OpenRailwayMap).

**Terrain** — hillshade, 3D terrain, and 3D buildings extruded from the vector
basemap.

**Reference** — place labels over imagery, and geotagged Wikipedia articles.

Each layer has an opacity slider and a legend; the NASA products are
time-dimensioned and follow the imagery-date picker.

## How it fits together

```
src/
  map/
    MapController.ts   owns the MapLibre instance, layer lifecycle, routing
    basemaps.ts        basemap style definitions
    overlayTypes.ts    the overlay contract and the layer slot order
    overlays/          one module per data layer, grouped by theme
  services/            one module per upstream API
  components/          panels, search, timeline, place card
  store.ts             app state (zustand)
```

Two details carry most of the weight:

**Overlays declare, they don't mutate.** `setStyle` destroys every source and
layer, so each overlay registers what it adds through an `OverlayContext`.
The controller can then re-mount the active set against a new basemap and tear
everything down again — timers, in-flight fetches, event handlers and DOM
markers included — without each layer writing its own cleanup.

**Draw order is fixed, not incidental.** Layers go into named slots
(`imagery` → `reference` → `points` → `route`) rather than simply on top, so
switching layers on in a different order can't bury the earthquakes under the
smoke.

## Notes

- `src/map/worker.ts` pins MapLibre's worker URL to a Vite-bundled worker.
  MapLibre resolves it at runtime, which no bundler can see through; without this
  the worker request falls through to the SPA fallback and every layer that parses
  geometry off the main thread (GeoJSON, vector tiles) silently draws nothing.
- NASA GIBS layers are requested over WMS rather than WMTS so that a product's
  tile-matrix depth can't mismatch the map's zoom levels. Product identifiers are
  collected at the top of `src/map/overlays/fire.ts`.
- The public Nominatim, OSRM and Overpass endpoints are shared community
  infrastructure with rate limits. They are fine for personal use; anything
  heavier should point at your own instances.

## Attribution

Map data © OpenStreetMap contributors. Imagery and data from OpenFreeMap, CARTO,
Esri, OpenTopoMap, NASA EOSDIS GIBS, USGS, RainViewer, Open-Meteo, ÖPNVKarte,
CyclOSM, OpenRailwayMap, AWS Terrain Tiles and Wikipedia. The in-app attribution
bar credits whichever sources are currently in use.
