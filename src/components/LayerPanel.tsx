import { useStore } from '../store';
import { useMapController } from '../mapContext';
import { OVERLAY_GROUPS, overlaysInGroup } from '../map/overlays';
import { utcDate } from '../map/overlays/helpers';
import { getBasemap } from '../map/basemaps';
import type { OverlayDef, OverlayStatus } from '../map/overlayTypes';

function StatusDot({ status }: { status?: OverlayStatus }) {
  if (!status || status.state === 'idle') return null;
  return (
    <span className={`status status--${status.state}`}>
      {status.state === 'loading' ? 'loading…' : status.detail}
    </span>
  );
}

function LayerRow({ def }: { def: OverlayDef }) {
  const active = useStore((s) => s.overlays.includes(def.id));
  const opacity = useStore((s) => s.opacities[def.id] ?? def.defaultOpacity ?? 1);
  const status = useStore((s) => s.statuses[def.id]);
  const basemap = useStore((s) => s.basemap);
  const toggleOverlay = useStore((s) => s.toggleOverlay);
  const setOpacity = useStore((s) => s.setOpacity);
  const controller = useMapController();

  const blocked = def.requiresVector && !getBasemap(basemap).vector;

  return (
    <div className={`layer ${active ? 'is-active' : ''} ${blocked ? 'is-blocked' : ''}`}>
      <label className="layer__head">
        <span className="layer__icon" aria-hidden="true">
          {def.icon}
        </span>
        <span className="layer__text">
          <span className="layer__name">
            {def.name}
            <StatusDot status={status} />
          </span>
          <span className="layer__desc">
            {blocked ? 'Switch to the Default or Minimal basemap to use this layer.' : def.description}
          </span>
        </span>
        <input
          type="checkbox"
          className="switch"
          checked={active}
          disabled={blocked}
          onChange={() => toggleOverlay(def.id)}
          aria-label={`Toggle ${def.name}`}
        />
      </label>

      {active && (
        <div className="layer__body">
          {def.adjustableOpacity && (
            <label className="layer__opacity">
              <span>{def.id === 'terrain3d' ? 'Exaggeration' : 'Opacity'}</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setOpacity(def.id, value);
                  controller?.setOpacity(def.id, value);
                }}
              />
            </label>
          )}

          {def.legend && (
            <ul className="legend">
              {def.legend.map((item) => (
                <li key={item.label}>
                  <span className={`legend__mark legend__mark--${item.shape ?? 'swatch'}`} style={{ background: item.color }} />
                  {item.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function LayerPanel() {
  const overlays = useStore((s) => s.overlays);
  const date = useStore((s) => s.date);
  const setDate = useStore((s) => s.setDate);
  const setOverlays = useStore((s) => s.setOverlays);

  const datedActive = overlays.some((id) => overlaysInGroup('Fire & smoke').concat(overlaysInGroup('Live data')).some((d) => d.id === id && d.dated));

  return (
    <div className="panel">
      <div className="panel__header">
        <h2>Data layers</h2>
        {overlays.length > 0 && (
          <button className="link-button" onClick={() => setOverlays([])}>
            Clear all ({overlays.length})
          </button>
        )}
      </div>

      {datedActive && (
        <label className="panel__date">
          <span>Imagery date</span>
          <input
            type="date"
            value={date}
            max={utcDate(0)}
            min="2012-01-01"
            onChange={(e) => setDate(e.target.value)}
          />
          <small>NASA products publish a day behind; yesterday is the safe default.</small>
        </label>
      )}

      {OVERLAY_GROUPS.map((group) => (
        <section key={group} className="panel__group">
          <h3>{group}</h3>
          {overlaysInGroup(group).map((def) => (
            <LayerRow key={def.id} def={def} />
          ))}
        </section>
      ))}
    </div>
  );
}
