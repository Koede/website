import { useEffect, useRef, useState } from 'react';
import { MapController } from './map/MapController';
import { MapContext } from './mapContext';
import { useStore } from './store';
import { readUrl, writeUrl } from './urlState';
import { dropPinAt } from './actions';
import { route as fetchRoute } from './services/osrm';
import { SearchBar } from './components/SearchBar';
import { LayerPanel } from './components/LayerPanel';
import { DirectionsPanel } from './components/DirectionsPanel';
import { PlaceCard } from './components/PlaceCard';
import { WeatherControls } from './components/WeatherControls';
import { ContextMenu } from './components/ContextMenu';
import { BasemapSwitcher } from './components/BasemapSwitcher';
import { AttributionBar } from './components/AttributionBar';
import type { Waypoint } from './types';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [controller, setController] = useState<MapController | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);

  const panel = useStore((s) => s.panel);
  const overlays = useStore((s) => s.overlays);
  const date = useStore((s) => s.date);
  const basemap = useStore((s) => s.basemap);
  const view = useStore((s) => s.view);
  const mode = useStore((s) => s.directions.mode);
  const waypoints = useStore((s) => s.directions.waypoints);

  /* Boot the map once, seeded from the URL hash. */
  useEffect(() => {
    if (!containerRef.current) return;
    const store = useStore.getState();
    const initial = readUrl();

    if (initial.basemap) store.setBasemap(initial.basemap);
    if (initial.overlays) store.setOverlays(initial.overlays);
    if (initial.view) store.setView(initial.view);

    const startView = initial.view ?? store.view;
    const instance = new MapController({
      container: containerRef.current,
      basemap: initial.basemap ?? store.basemap,
      center: startView.center,
      zoom: startView.zoom,
      pitch: startView.pitch,
      bearing: startView.bearing,
      date: store.date,
      opacities: store.opacities,
      hooks: {
        setStatus: (id, status) => useStore.getState().setStatus(id, status),
        selectPlace: (place) => {
          useStore.getState().setPlace(place);
          instance.showPin(place);
        },
        setRadarState: (state) => useStore.getState().setRadar(state),
        onMapClick: (lngLat) => void dropPinAt(instance, lngLat),
        onViewChange: (next) => useStore.getState().setView(next),
        onContextMenu: (point, lngLat) => useStore.getState().setContextMenu({ ...point, lngLat }),
      },
    });

    setController(instance);
    return () => instance.destroy();
  }, []);

  /* Push declarative state down into the map. */
  useEffect(() => controller?.setOverlays(overlays), [controller, overlays]);
  useEffect(() => controller?.setDate(date), [controller, date]);

  /* Keep the shareable URL in step with the view. */
  useEffect(() => {
    const timer = window.setTimeout(() => writeUrl({ view, basemap, overlays }), 250);
    return () => window.clearTimeout(timer);
  }, [view, basemap, overlays]);

  /* Recalculate the route whenever the endpoints or the travel mode change. */
  useEffect(() => {
    if (!controller) return;
    const filled = waypoints.filter((w): w is Waypoint => w !== null);
    if (filled.length < 2) {
      controller.clearRoutes();
      useStore.getState().setRoutes([]);
      return;
    }

    const abort = new AbortController();
    const store = useStore.getState();
    store.setRouteLoading(true);

    void (async () => {
      try {
        const routes = await fetchRoute(
          filled.map((w) => w.lngLat),
          mode,
          abort.signal,
        );
        if (abort.signal.aborted) return;
        useStore.getState().setRoutes(routes);
        controller.setRoutes(routes, filled);
        controller.fitRoute(routes[0]);
      } catch (error) {
        if (!abort.signal.aborted) useStore.getState().setRouteError((error as Error).message);
      }
    })();

    return () => abort.abort();
  }, [controller, waypoints, mode]);

  /* Escape closes transient UI. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') useStore.getState().setContextMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <MapContext.Provider value={controller}>
      <div className="app">
        <div className="map" ref={containerRef} />

        <aside className={`sidebar ${sheetOpen ? 'is-open' : ''}`}>
          <SearchBar />
          <button className="sidebar__grip" onClick={() => setSheetOpen((v) => !v)} aria-label="Toggle panel">
            <span />
          </button>
          <div className="sidebar__scroll">
            {panel === 'directions' ? <DirectionsPanel /> : <LayerPanel />}
            <PlaceCard />
          </div>
        </aside>

        <WeatherControls />
        <BasemapSwitcher />
        <AttributionBar />
        <ContextMenu />
      </div>
    </MapContext.Provider>
  );
}
