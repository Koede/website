import { useState } from 'react';
import { BASEMAPS } from '../map/basemaps';
import { useStore } from '../store';
import { useMapController } from '../mapContext';

export function BasemapSwitcher() {
  const [open, setOpen] = useState(false);
  const basemap = useStore((s) => s.basemap);
  const setBasemap = useStore((s) => s.setBasemap);
  const controller = useMapController();
  const current = BASEMAPS.find((b) => b.id === basemap) ?? BASEMAPS[0];

  return (
    <div className={`basemaps ${open ? 'is-open' : ''}`} onMouseLeave={() => setOpen(false)}>
      <button className="basemaps__trigger" onClick={() => setOpen((v) => !v)} onMouseEnter={() => setOpen(true)}>
        <span className="basemaps__swatch" style={{ background: current.swatch }} />
        <span>
          <strong>{current.name}</strong>
          <small>Base map</small>
        </span>
      </button>

      {open && (
        <div className="basemaps__grid">
          {BASEMAPS.map((option) => (
            <button
              key={option.id}
              className={`basemaps__option ${option.id === basemap ? 'is-active' : ''}`}
              onClick={() => {
                setBasemap(option.id);
                controller?.setBasemap(option.id);
                setOpen(false);
              }}
            >
              <span className="basemaps__swatch" style={{ background: option.swatch }} />
              <strong>{option.name}</strong>
              <small>{option.blurb}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
