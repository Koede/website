import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useMapController } from '../mapContext';
import { geocode } from '../services/nominatim';
import { stepGlyph } from '../services/osrm';
import { formatDistance, formatDuration } from '../map/overlays/helpers';
import type { TravelMode, Waypoint } from '../types';

const MODES: { id: TravelMode; label: string; glyph: string }[] = [
  { id: 'driving', label: 'Drive', glyph: '🚗' },
  { id: 'cycling', label: 'Cycle', glyph: '🚲' },
  { id: 'walking', label: 'Walk', glyph: '🚶' },
];

function WaypointField({ index, waypoint }: { index: number; waypoint: Waypoint | null }) {
  const [query, setQuery] = useState(waypoint?.label ?? '');
  const [options, setOptions] = useState<Waypoint[]>([]);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController>(undefined);
  const setWaypoint = useStore((s) => s.setWaypoint);
  const removeWaypoint = useStore((s) => s.removeWaypoint);
  const total = useStore((s) => s.directions.waypoints.length);
  const controller = useMapController();

  // Keep the field in step with pins set from the map or the place card.
  useEffect(() => {
    setQuery(waypoint?.label ?? '');
  }, [waypoint?.label]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3 || trimmed === waypoint?.label) {
      setOptions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      try {
        const found = await geocode(trimmed, abortRef.current.signal);
        setOptions(found.map((p) => ({ label: p.name, lngLat: p.lngLat })));
        setOpen(true);
      } catch {
        setOptions([]);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query, waypoint?.label]);

  const label = index === 0 ? 'A' : index === total - 1 ? 'B' : String(index);

  return (
    <div className="waypoint">
      <span className="waypoint__badge" data-role={index === 0 ? 'origin' : index === total - 1 ? 'destination' : 'via'}>
        {label}
      </span>
      <input
        value={query}
        placeholder={index === 0 ? 'Choose a starting point' : 'Choose a destination'}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => options.length && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
      />
      <button
        className="waypoint__locate"
        title="Use map centre"
        onClick={() => {
          const centre = controller?.map.getCenter();
          if (!centre) return;
          setWaypoint(index, {
            label: `${centre.lat.toFixed(4)}, ${centre.lng.toFixed(4)}`,
            lngLat: [centre.lng, centre.lat],
          });
        }}
      >
        ◎
      </button>
      {total > 2 && (
        <button className="waypoint__remove" title="Remove stop" onClick={() => removeWaypoint(index)}>
          ✕
        </button>
      )}

      {open && options.length > 0 && (
        <ul className="waypoint__options">
          {options.map((option) => (
            <li key={`${option.label}-${option.lngLat.join()}`}>
              <button
                onMouseDown={() => {
                  setWaypoint(index, option);
                  setQuery(option.label);
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DirectionsPanel() {
  const directions = useStore((s) => s.directions);
  const units = useStore((s) => s.units);
  const setMode = useStore((s) => s.setMode);
  const swap = useStore((s) => s.swapWaypoints);
  const addWaypoint = useStore((s) => s.addWaypoint);
  const setActiveRoute = useStore((s) => s.setActiveRoute);
  const clear = useStore((s) => s.clearDirections);
  const controller = useMapController();

  const imperial = units === 'imperial';
  const active = directions.routes[directions.active];

  return (
    <div className="panel">
      <div className="panel__header">
        <h2>Directions</h2>
        <button className="link-button" onClick={clear}>
          Clear
        </button>
      </div>

      <div className="modes">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            className={`modes__item ${directions.mode === mode.id ? 'is-active' : ''}`}
            onClick={() => setMode(mode.id)}
          >
            <span aria-hidden="true">{mode.glyph}</span>
            {mode.label}
          </button>
        ))}
      </div>

      <div className="waypoints">
        {directions.waypoints.map((waypoint, index) => (
          <WaypointField key={index} index={index} waypoint={waypoint} />
        ))}
        <div className="waypoints__tools">
          <button className="link-button" onClick={addWaypoint}>
            + Add stop
          </button>
          <button className="link-button" onClick={swap}>
            ⇅ Reverse
          </button>
        </div>
      </div>

      {directions.loading && <p className="panel__note">Finding the best route…</p>}
      {directions.error && <p className="panel__note panel__note--error">{directions.error}</p>}

      {directions.routes.length > 0 && (
        <>
          <ul className="routes">
            {directions.routes.map((route, index) => (
              <li key={index}>
                <button
                  className={`routes__item ${index === directions.active ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveRoute(index);
                    controller?.setActiveRoute(index);
                    controller?.fitRoute(route);
                  }}
                >
                  <strong>{formatDuration(route.duration)}</strong>
                  <span>{formatDistance(route.distance, imperial)}</span>
                  {index === 0 && <em>fastest</em>}
                </button>
              </li>
            ))}
          </ul>

          {active && (
            <ol className="steps">
              {active.steps.map((step, index) => (
                <li key={index}>
                  <span className="steps__glyph" aria-hidden="true">
                    {stepGlyph(step)}
                  </span>
                  <span className="steps__text">
                    {step.instruction}
                    {step.distance > 0 && <em>{formatDistance(step.distance, imperial)}</em>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {!directions.routes.length && !directions.loading && (
        <p className="panel__note">
          Right-click anywhere on the map for “Directions from here”, or drop pins by clicking.
        </p>
      )}
    </div>
  );
}
