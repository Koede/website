import { useStore } from '../store';
import { useActions } from '../actions';
import { useMapController } from '../mapContext';

export function ContextMenu() {
  const menu = useStore((s) => s.contextMenu);
  const setMenu = useStore((s) => s.setContextMenu);
  const actions = useActions();
  const controller = useMapController();

  if (!menu) return null;

  const label = `${menu.lngLat[1].toFixed(5)}, ${menu.lngLat[0].toFixed(5)}`;

  return (
    <div className="context-menu" style={{ left: menu.x, top: menu.y }} onMouseLeave={() => setMenu(null)}>
      <button onClick={() => void actions.dropPin(menu.lngLat)}>Forecast for this spot</button>
      <button
        onClick={() => {
          controller?.map.easeTo({ center: menu.lngLat, duration: 600 });
          setMenu(null);
        }}
      >
        Centre the map here
      </button>
      <button
        onClick={() => {
          void navigator.clipboard?.writeText(label);
          setMenu(null);
        }}
      >
        Copy coordinates
      </button>
      <div className="context-menu__coords">{label}</div>
    </div>
  );
}
