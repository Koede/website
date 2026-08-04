import { useStore } from '../store';
import { getBasemap } from '../map/basemaps';
import { getOverlay } from '../map/overlays';

/**
 * Every provider here is used under terms that require visible credit, so the
 * bar lists the basemap plus whichever data layers are switched on.
 */
export function AttributionBar() {
  const basemap = useStore((s) => s.basemap);
  const overlays = useStore((s) => s.overlays);

  const credits = new Set<string>();
  const base = getBasemap(basemap);
  if (typeof base.style === 'string') {
    credits.add('<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>');
    credits.add(
      '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>',
    );
  } else {
    const source = Object.values(base.style.sources)[0] as { attribution?: string };
    if (source?.attribution) credits.add(source.attribution);
  }

  for (const id of overlays) {
    const overlay = getOverlay(id);
    if (overlay) credits.add(overlay.attribution);
  }

  return (
    <div className="attribution">
      <span dangerouslySetInnerHTML={{ __html: [...credits].join(' · ') }} />
    </div>
  );
}
