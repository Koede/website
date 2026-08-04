import { useStore } from '../store';
import { useActions } from '../actions';

export function PlaceCard() {
  const place = useStore((s) => s.place);
  const loading = useStore((s) => s.placeLoading);
  const actions = useActions();

  if (!place) return null;

  return (
    <div className="place-card">
      <button className="place-card__close" aria-label="Close" onClick={() => actions.clearPlace()}>
        ✕
      </button>

      <div className="place-card__head">
        <span className="place-card__icon" aria-hidden="true">
          {place.icon ?? '📍'}
        </span>
        <div>
          <h3>{place.name}</h3>
          {place.subtitle && <p>{place.subtitle}</p>}
          {loading && <p className="place-card__loading">Looking up address…</p>}
        </div>
      </div>

      {place.rows && place.rows.length > 0 && (
        <dl className="place-card__rows">
          {place.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="place-card__actions">
        <button className="button button--primary" onClick={() => actions.routeFrom(place, 1)}>
          ↱ Directions
        </button>
        <button className="button" onClick={() => actions.routeFrom(place, 0)}>
          Start here
        </button>
        <button
          className="button"
          onClick={() => void navigator.clipboard?.writeText(`${place.lngLat[1]}, ${place.lngLat[0]}`)}
        >
          Copy coords
        </button>
        {place.link && (
          <a className="button" href={place.link.href} target="_blank" rel="noreferrer">
            {place.link.label}
          </a>
        )}
      </div>
    </div>
  );
}
