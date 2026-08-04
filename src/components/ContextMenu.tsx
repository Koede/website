import { useStore } from '../store';
import { useActions } from '../actions';

/** The right-click menu: the fastest way to start a route from an arbitrary point. */
export function ContextMenu() {
  const menu = useStore((s) => s.contextMenu);
  const setMenu = useStore((s) => s.setContextMenu);
  const setWaypoint = useStore((s) => s.setWaypoint);
  const setPanel = useStore((s) => s.setPanel);
  const actions = useActions();

  if (!menu) return null;

  const label = `${menu.lngLat[1].toFixed(5)}, ${menu.lngLat[0].toFixed(5)}`;
  const asWaypoint = (index: 0 | 1) => {
    setWaypoint(index, { label, lngLat: menu.lngLat });
    setPanel('directions');
    setMenu(null);
  };

  return (
    <div className="context-menu" style={{ left: menu.x, top: menu.y }} onMouseLeave={() => setMenu(null)}>
      <button onClick={() => asWaypoint(0)}>Directions from here</button>
      <button onClick={() => asWaypoint(1)}>Directions to here</button>
      <button onClick={() => void actions.dropPin(menu.lngLat)}>What’s here?</button>
      <div className="context-menu__coords">{label}</div>
    </div>
  );
}
