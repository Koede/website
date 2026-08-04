import { useEffect, useRef, useState } from 'react';
import { MapController } from './map/MapController';
import { MapContext } from './mapContext';
import { useStore } from './store';
import { readUrl, writeUrl } from './urlState';
import { dropPinAt } from './actions';
import { SearchBar } from './components/SearchBar';
import { LayerPanel } from './components/LayerPanel';
import { PlaceCard } from './components/PlaceCard';
import { WeatherControls } from './components/WeatherControls';
import { ContextMenu } from './components/ContextMenu';
import { BasemapSwitcher } from './components/BasemapSwitcher';
import { AttributionBar } from './components/AttributionBar';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [controller, setController] = useState<MapController | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);

  const overlays = useStore((s) => s.overlays);
  const date = useStore((s) => s.date);
  const basemap = useStore((s) => s.basemap);
  const view = useStore((s) => s.view);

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
            <PlaceCard />
            <LayerPanel />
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
