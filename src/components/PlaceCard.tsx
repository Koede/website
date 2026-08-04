import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import {
  describeWeather,
  fetchPointForecast,
  weatherGlyph,
  type PointForecast,
} from '../services/openMeteo';
import type { Units } from '../store';

function temp(celsius: number, units: Units): string {
  return `${Math.round(units === 'imperial' ? celsius * 1.8 + 32 : celsius)}°`;
}

function wind(kmh: number, units: Units): string {
  return units === 'imperial' ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`;
}

function rain(mm: number, units: Units): string {
  return units === 'imperial' ? `${(mm / 25.4).toFixed(2)} in` : `${mm.toFixed(1)} mm`;
}

/** Compass point for a wind bearing, which reads better than degrees. */
function bearingLabel(degrees: number): string {
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return points[Math.round(degrees / 22.5) % 16];
}

function HourStrip({ forecast, units }: { forecast: PointForecast; units: Units }) {
  const peak = Math.max(...forecast.hours.map((h) => h.temperature));
  const floor = Math.min(...forecast.hours.map((h) => h.temperature));
  const span = Math.max(1, peak - floor);

  return (
    <ol className="hours">
      {forecast.hours.map((hour) => (
        <li key={hour.time}>
          <span className="hours__temp">{temp(hour.temperature, units)}</span>
          {/* Bar height encodes the temperature within the 12-hour range. */}
          <span className="hours__bar" style={{ height: `${18 + ((hour.temperature - floor) / span) * 26}px` }} />
          <span className="hours__glyph">{weatherGlyph(hour.weatherCode)}</span>
          <span className="hours__time">{hour.time.slice(11, 13)}</span>
        </li>
      ))}
    </ol>
  );
}

export function PlaceCard() {
  const place = useStore((s) => s.place);
  const loading = useStore((s) => s.placeLoading);
  const units = useStore((s) => s.units);
  const actions = useActions();

  const [forecast, setForecast] = useState<PointForecast | undefined>();
  const [error, setError] = useState<string | undefined>();

  const key = place ? place.lngLat.join(',') : '';

  useEffect(() => {
    if (!place) return;
    const abort = new AbortController();
    setForecast(undefined);
    setError(undefined);
    fetchPointForecast(place.lngLat, abort.signal)
      .then(setForecast)
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => abort.abort();
    // Refetch per location, not per re-render of the same spot.
  }, [key, place]);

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
          {loading && <p className="place-card__loading">Looking up this spot…</p>}
        </div>
      </div>

      {forecast && (
        <>
          <div className="conditions">
            <span className="conditions__glyph" aria-hidden="true">
              {weatherGlyph(forecast.weatherCode)}
            </span>
            <span className="conditions__temp">{temp(forecast.temperature, units)}</span>
            <span className="conditions__detail">
              <strong>{describeWeather(forecast.weatherCode)}</strong>
              <span>Feels like {temp(forecast.apparent, units)}</span>
            </span>
          </div>

          <dl className="place-card__rows">
            <div>
              <dt>Wind</dt>
              <dd>
                {wind(forecast.windSpeed, units)} {bearingLabel(forecast.windDirection)}
              </dd>
            </div>
            <div>
              <dt>Humidity</dt>
              <dd>{Math.round(forecast.humidity)}%</dd>
            </div>
            <div>
              <dt>Precipitation</dt>
              <dd>{rain(forecast.precipitation, units)}</dd>
            </div>
          </dl>

          <HourStrip forecast={forecast} units={units} />
        </>
      )}

      {!forecast && !error && <p className="place-card__loading">Fetching conditions…</p>}
      {error && <p className="panel__note panel__note--error">Couldn’t load conditions: {error}</p>}

      <div className="place-card__actions">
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
